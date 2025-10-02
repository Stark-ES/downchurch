// ============================================
// FILE: src/controllers/statsController.ts
// 통계 컨트롤러
// ============================================
import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';

// 내 통계 조회
export const getMyStats = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const [user, reflectionCount, qtCount, followingCount, followersCount, groupsCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          totalDaysCompleted: true,
          currentStreak: true,
          maxStreak: true,
          totalXp: true,
          level: true,
        },
      }),
      prisma.reflection.count({ where: { userId } }),
      prisma.qT.count({ where: { userId } }),
      prisma.follow.count({ where: { followerId: userId } }),
      prisma.follow.count({ where: { followingId: userId } }),
      prisma.groupMember.count({ where: { userId } }),
    ]);

    // 맞팔 수 계산
    const mutualCount = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(DISTINCT u.id) as count
      FROM users u
      INNER JOIN follows f1 ON (
        (f1.follower_id = ${userId} AND f1.following_id = u.id)
      )
      INNER JOIN follows f2 ON (
        (f2.follower_id = u.id AND f2.following_id = ${userId})
      )
    `;

    // 총 좋아요 받은 수
    const totalLikes = await prisma.like.count({
      where: {
        OR: [
          {
            targetType: 'reflection',
            targetId: {
              in: (await prisma.reflection.findMany({
                where: { userId },
                select: { id: true },
              })).map((r) => r.id),
            },
          },
          {
            targetType: 'qt',
            targetId: {
              in: (await prisma.qT.findMany({
                where: { userId },
                select: { id: true },
              })).map((q) => q.id),
            },
          },
        ],
      },
    });

    // 총 댓글 받은 수
    const totalComments = await prisma.comment.count({
      where: {
        OR: [
          {
            targetType: 'reflection',
            targetId: {
              in: (await prisma.reflection.findMany({
                where: { userId },
                select: { id: true },
              })).map((r) => r.id),
            },
          },
          {
            targetType: 'qt',
            targetId: {
              in: (await prisma.qT.findMany({
                where: { userId },
                select: { id: true },
              })).map((q) => q.id),
            },
          },
        ],
      },
    });

    const progressPercentage = Math.round((user?.totalDaysCompleted || 0) / 90 * 100 * 10) / 10;

    return res.json(
      successResponse({
        reading: {
          totalDaysCompleted: user?.totalDaysCompleted || 0,
          progressPercentage,
          currentStreak: user?.currentStreak || 0,
          maxStreak: user?.maxStreak || 0,
        },
        reflection: {
          totalReflections: reflectionCount,
          totalLikes,
          totalComments,
        },
        qt: {
          totalQt: qtCount,
        },
        social: {
          followingCount,
          followersCount,
          mutualCount: Number(mutualCount[0]?.count || 0),
          groupsCount,
        },
        xp: {
          totalXp: user?.totalXp || 0,
          level: user?.level || 1,
        },
      })
    );
  } catch (error) {
    console.error('Get my stats error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '통계 조회 중 오류가 발생했습니다')
    );
  }
};

// 그룹 통계 조회
export const getGroupStats = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { groupId } = req.params;

    // 그룹 멤버 확인
    const member = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: parseInt(groupId),
          userId,
        },
      },
    });

    if (!member) {
      return res.status(403).json(
        errorResponse('NOT_GROUP_MEMBER', '그룹 멤버만 조회할 수 있습니다')
      );
    }

    // 그룹 멤버들 조회
    const members = await prisma.groupMember.findMany({
      where: { groupId: parseInt(groupId) },
      include: {
        user: {
          select: {
            id: true,
            nickname: true,
            totalDaysCompleted: true,
            currentStreak: true,
          },
        },
      },
    });

    // 통계 계산
    const totalMembers = members.length;
    const avgProgress = members.reduce((sum, m) => sum + m.user.totalDaysCompleted, 0) / totalMembers;
    const activeThisWeek = members.filter((m) => m.user.currentStreak > 0).length;
    const completionRate = (activeThisWeek / totalMembers) * 100;

    // 상위 멤버 (진행률 기준)
    const topMembers = members
      .sort((a, b) => b.user.totalDaysCompleted - a.user.totalDaysCompleted)
      .slice(0, 5)
      .map((m, index) => ({
        rank: index + 1,
        userId: m.user.id,
        nickname: m.user.nickname,
        totalDaysCompleted: m.user.totalDaysCompleted,
        progressPercentage: Math.round((m.user.totalDaysCompleted / 90) * 100 * 10) / 10,
      }));

    return res.json(
      successResponse({
        groupId: parseInt(groupId),
        totalMembers,
        averageProgress: Math.round(avgProgress * 10) / 10,
        activeThisWeek,
        completionRate: Math.round(completionRate * 10) / 10,
        topMembers,
      })
    );
  } catch (error) {
    console.error('Get group stats error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '그룹 통계 조회 중 오류가 발생했습니다')
    );
  }
};