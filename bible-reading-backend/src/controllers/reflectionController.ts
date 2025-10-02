// src/controllers/reflectionController.ts (수정됨)
// 묵상록 컨트롤러 - 트랜잭션 오류 수정

import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';
import { XP_SOURCES, calculateLevel } from '../utils/xp';
import { calculateStreak, checkStreakBonuses } from '../services/streakService';
import { checkBadgeConditions } from '../services/badgeService';

// 묵상록 작성
export const createReflection = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { dayNumber, favoriteVerse, content, visibility } = req.body;

    // 해당 날짜가 이미 완료되었는지 확인
    const existingProgress = await prisma.userProgress.findUnique({
      where: {
        userId_dayNumber: { userId, dayNumber },
      },
    });

    const isNewCompletion = !existingProgress || !existingProgress.isCompleted;

    // 트랜잭션: 묵상록 생성 + 진행상황 업데이트 + XP 추가
    const result = await prisma.$transaction(async (tx) => {
      // 묵상록 생성
      const reflection = await tx.reflection.create({
        data: {
          userId,
          dayNumber,
          favoriteVerse,
          content,
          visibility: visibility || 'private',
        },
      });

      // 진행상황 업데이트 (통독 완료 처리)
      await tx.userProgress.upsert({
        where: {
          userId_dayNumber: { userId, dayNumber },
        },
        create: {
          userId,
          dayNumber,
          isCompleted: true,
          completedAt: new Date(),
        },
        update: {
          isCompleted: true,
          completedAt: new Date(),
        },
      });

      // XP 추가
      await tx.experience.create({
        data: {
          userId,
          xpAmount: XP_SOURCES.REFLECTION,
          source: 'reflection',
          description: '묵상록 작성',
        },
      });

      // 사용자 통계 업데이트 (새로 완료한 날짜인 경우만 카운트 증가)
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { totalXp: true, totalDaysCompleted: true },
      });

      const newTotalXp = (user?.totalXp || 0) + XP_SOURCES.REFLECTION;
      const newLevel = calculateLevel(newTotalXp);
      const newTotalDays = isNewCompletion 
        ? (user?.totalDaysCompleted || 0) + 1 
        : (user?.totalDaysCompleted || 0);

      // 연속일수 계산
      const newStreak = await calculateStreak(userId);

      await tx.user.update({
        where: { id: userId },
        data: {
          totalXp: newTotalXp,
          level: newLevel,
          totalDaysCompleted: newTotalDays,
          currentStreak: newStreak,
          maxStreak: {
            set: Math.max(newStreak, user?.totalDaysCompleted || 0),
          },
        },
      });

      return { 
        reflection, 
        xpEarned: XP_SOURCES.REFLECTION,
        newStreak,
      };
    });

    // 트랜잭션 외부에서 연속일수 보너스 체크
    await checkStreakBonuses(userId, result.newStreak);

    // 배지 조건 체크
    await checkBadgeConditions(userId);

    return res.status(201).json(
      successResponse(
        {
          reflectionId: result.reflection.id,
          userId: result.reflection.userId,
          dayNumber: result.reflection.dayNumber,
          favoriteVerse: result.reflection.favoriteVerse,
          content: result.reflection.content,
          visibility: result.reflection.visibility,
          createdAt: result.reflection.createdAt,
          xpEarned: result.xpEarned,
          currentStreak: result.newStreak,
        },
        `묵상록이 작성되었습니다. +${result.xpEarned} XP`
      )
    );
  } catch (error) {
    console.error('Create reflection error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '묵상록 작성 중 오류가 발생했습니다')
    );
  }
};

// 묵상록 수정
export const updateReflection = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { reflectionId } = req.params;
    const { favoriteVerse, content, visibility } = req.body;

    const reflection = await prisma.reflection.findUnique({
      where: { id: parseInt(reflectionId) },
    });

    if (!reflection) {
      return res.status(404).json(
        errorResponse('REFLECTION_NOT_FOUND', '묵상록을 찾을 수 없습니다')
      );
    }

    if (reflection.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '수정 권한이 없습니다')
      );
    }

    const updated = await prisma.reflection.update({
      where: { id: parseInt(reflectionId) },
      data: {
        favoriteVerse: favoriteVerse || reflection.favoriteVerse,
        content: content || reflection.content,
        visibility: visibility || reflection.visibility,
      },
    });

    return res.json(
      successResponse({
        reflectionId: updated.id,
        favoriteVerse: updated.favoriteVerse,
        content: updated.content,
        visibility: updated.visibility,
        updatedAt: updated.updatedAt,
      }, '묵상록이 수정되었습니다')
    );
  } catch (error) {
    console.error('Update reflection error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '묵상록 수정 중 오류가 발생했습니다')
    );
  }
};

// 묵상록 삭제
export const deleteReflection = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { reflectionId } = req.params;

    const reflection = await prisma.reflection.findUnique({
      where: { id: parseInt(reflectionId) },
    });

    if (!reflection) {
      return res.status(404).json(
        errorResponse('REFLECTION_NOT_FOUND', '묵상록을 찾을 수 없습니다')
      );
    }

    if (reflection.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '삭제 권한이 없습니다')
      );
    }

    await prisma.reflection.delete({
      where: { id: parseInt(reflectionId) },
    });

    return res.json(
      successResponse(null, '묵상록이 삭제되었습니다')
    );
  } catch (error) {
    console.error('Delete reflection error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '묵상록 삭제 중 오류가 발생했습니다')
    );
  }
};

// 내 묵상록 목록
export const getMyReflections = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [reflections, total] = await Promise.all([
      prisma.reflection.findMany({
        where: { userId },
        include: {
          user: {
            select: {
              nickname: true,
              profileImage: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.reflection.count({ where: { userId } }),
    ]);

    // 각 묵상록의 성경 본문 정보 가져오기
    const reflectionsWithScripture = await Promise.all(
      reflections.map(async (r) => {
        const bibleContent = await prisma.bibleContent.findFirst({
          where: { dayNumber: r.dayNumber },
          select: { scriptureReference: true },
        });

        return {
          reflectionId: r.id,
          dayNumber: r.dayNumber,
          scriptureReference: bibleContent?.scriptureReference || '',
          favoriteVerse: r.favoriteVerse.substring(0, 50) + '...',
          content: r.content.substring(0, 100) + '...',
          visibility: r.visibility,
          likesCount: r.likesCount,
          commentsCount: r.commentsCount,
          createdAt: r.createdAt,
        };
      })
    );

    return res.json(
      successResponse({
        reflections: reflectionsWithScripture,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get my reflections error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '묵상록 목록 조회 중 오류가 발생했습니다')
    );
  }
};

// 특정 묵상록 상세 조회
export const getReflectionDetail = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { reflectionId } = req.params;

    const reflection = await prisma.reflection.findUnique({
      where: { id: parseInt(reflectionId) },
      include: {
        user: {
          select: {
            id: true,
            nickname: true,
            profileImage: true,
            church: true,
          },
        },
      },
    });

    if (!reflection) {
      return res.status(404).json(
        errorResponse('REFLECTION_NOT_FOUND', '묵상록을 찾을 수 없습니다')
      );
    }

    // 공개 범위 체크
    if (reflection.visibility === 'private' && reflection.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '조회 권한이 없습니다')
      );
    }

    // mutual일 경우 맞팔 확인
    if (reflection.visibility === 'mutual' && reflection.userId !== userId) {
      const isMutual = await prisma.follow.count({
        where: {
          OR: [
            { followerId: userId, followingId: reflection.userId },
            { followerId: reflection.userId, followingId: userId },
          ],
        },
      });

      if (isMutual < 2) {
        return res.status(403).json(
          errorResponse('FORBIDDEN', '맞팔 상태에서만 조회 가능합니다')
        );
      }
    }

    // 성경 본문 정보
    const bibleContent = await prisma.bibleContent.findFirst({
      where: { dayNumber: reflection.dayNumber },
      select: { scriptureReference: true },
    });

    // 좋아요 여부
    const isLiked = await prisma.like.findUnique({
      where: {
        targetType_targetId_userId: {
          targetType: 'reflection',
          targetId: reflection.id,
          userId,
        },
      },
    });

    // 댓글 조회
    const comments = await prisma.comment.findMany({
      where: {
        targetType: 'reflection',
        targetId: reflection.id,
      },
      include: {
        user: {
          select: {
            id: true,
            nickname: true,
            profileImage: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 10,
    });

    return res.json(
      successResponse({
        reflectionId: reflection.id,
        user: reflection.user,
        dayNumber: reflection.dayNumber,
        scriptureReference: bibleContent?.scriptureReference || '',
        favoriteVerse: reflection.favoriteVerse,
        content: reflection.content,
        visibility: reflection.visibility,
        likesCount: reflection.likesCount,
        commentsCount: reflection.commentsCount,
        isLiked: !!isLiked,
        createdAt: reflection.createdAt,
        comments: comments.map((c) => ({
          commentId: c.id,
          user: c.user,
          content: c.content,
          createdAt: c.createdAt,
        })),
      })
    );
  } catch (error) {
    console.error('Get reflection detail error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '묵상록 조회 중 오류가 발생했습니다')
    );
  }
};

// 묵상록 피드 조회
export const getReflectionFeed = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const type = (req.query.type as string) || 'mutual';
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    let whereClause: any = {
      visibility: type,
    };

    // mutual일 경우 맞팔 사용자만
    if (type === 'mutual') {
      const mutualUsers = await prisma.$queryRaw<{ id: number }[]>`
        SELECT DISTINCT 
          CASE 
            WHEN f1.follower_id = ${userId} THEN f1.following_id
            ELSE f1.follower_id
          END as id
        FROM follows f1
        INNER JOIN follows f2 ON (
          (f1.follower_id = f2.following_id AND f1.following_id = f2.follower_id)
        )
        WHERE f1.follower_id = ${userId} OR f1.following_id = ${userId}
      `;

      whereClause.userId = {
        in: mutualUsers.map((u) => u.id),
      };
    }

    const [reflections, total] = await Promise.all([
      prisma.reflection.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              id: true,
              nickname: true,
              profileImage: true,
              church: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.reflection.count({ where: whereClause }),
    ]);

    const reflectionsWithScripture = await Promise.all(
      reflections.map(async (r) => {
        const bibleContent = await prisma.bibleContent.findFirst({
          where: { dayNumber: r.dayNumber },
          select: { scriptureReference: true },
        });

        return {
          reflectionId: r.id,
          user: r.user,
          dayNumber: r.dayNumber,
          scriptureReference: bibleContent?.scriptureReference || '',
          favoriteVerse: r.favoriteVerse.substring(0, 100) + '...',
          content: r.content.substring(0, 150) + '...',
          likesCount: r.likesCount,
          commentsCount: r.commentsCount,
          createdAt: r.createdAt,
        };
      })
    );

    return res.json(
      successResponse({
        reflections: reflectionsWithScripture,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get reflection feed error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '묵상록 피드 조회 중 오류가 발생했습니다')
    );
  }
};