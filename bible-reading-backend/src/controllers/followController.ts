// src/controllers/followController.ts
// 팔로우 컨트롤러

import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';

// 팔로우하기
export const followUser = async (req: AuthRequest, res: Response) => {
  try {
    const followerId = req.user!.userId;
    const { userId } = req.params;
    const followingId = parseInt(userId);

    // 자기 자신 팔로우 방지
    if (followerId === followingId) {
      return res.status(400).json(
        errorResponse('CANNOT_FOLLOW_SELF', '자기 자신을 팔로우할 수 없습니다')
      );
    }

    // 대상 사용자 존재 확인
    const targetUser = await prisma.user.findUnique({
      where: { id: followingId },
    });

    if (!targetUser) {
      return res.status(404).json(
        errorResponse('USER_NOT_FOUND', '사용자를 찾을 수 없습니다')
      );
    }

    // 이미 팔로우 중인지 확인
    const existing = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId,
        },
      },
    });

    if (existing) {
      return res.status(409).json(
        errorResponse('ALREADY_FOLLOWING', '이미 팔로우 중입니다')
      );
    }

    // 팔로우 생성
    const follow = await prisma.follow.create({
      data: {
        followerId,
        followingId,
      },
    });

    // 맞팔 여부 확인
    const reverseFollow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: followingId,
          followingId: followerId,
        },
      },
    });

    const isMutual = !!reverseFollow;

    // 알림 생성
    await prisma.notification.create({
      data: {
        userId: followingId,
        type: 'follow',
        title: '새로운 팔로워',
        message: `${req.user!.nickname}님이 회원님을 팔로우했습니다`,
        data: {
          userId: followerId,
          nickname: req.user!.nickname,
        },
      },
    });

    return res.status(201).json(
      successResponse(
        {
          followId: follow.id,
          followerId,
          followingId,
          isMutual,
          createdAt: follow.createdAt,
        },
        '팔로우했습니다'
      )
    );
  } catch (error) {
    console.error('Follow user error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '팔로우 중 오류가 발생했습니다')
    );
  }
};

// 언팔로우하기
export const unfollowUser = async (req: AuthRequest, res: Response) => {
  try {
    const followerId = req.user!.userId;
    const { userId } = req.params;
    const followingId = parseInt(userId);

    const follow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId,
        },
      },
    });

    if (!follow) {
      return res.status(404).json(
        errorResponse('NOT_FOLLOWING', '팔로우하지 않은 사용자입니다')
      );
    }

    await prisma.follow.delete({
      where: {
        followerId_followingId: {
          followerId,
          followingId,
        },
      },
    });

    return res.json(
      successResponse(null, '언팔로우했습니다')
    );
  } catch (error) {
    console.error('Unfollow user error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '언팔로우 중 오류가 발생했습니다')
    );
  }
};

// 팔로잉 목록 조회
export const getFollowing = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [follows, total] = await Promise.all([
      prisma.follow.findMany({
        where: { followerId: userId },
        include: {
          following: {
            select: {
              id: true,
              nickname: true,
              church: true,
              profileImage: true,
              currentStreak: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.follow.count({ where: { followerId: userId } }),
    ]);

    // 맞팔 여부 확인
    const followingWithMutual = await Promise.all(
      follows.map(async (f) => {
        const reverseFollow = await prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: f.followingId,
              followingId: userId,
            },
          },
        });

        return {
          userId: f.following.id,
          nickname: f.following.nickname,
          church: f.following.church,
          profileImage: f.following.profileImage,
          isMutual: !!reverseFollow,
          currentStreak: f.following.currentStreak,
          followedAt: f.createdAt,
        };
      })
    );

    return res.json(
      successResponse({
        following: followingWithMutual,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get following error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '팔로잉 목록 조회 중 오류가 발생했습니다')
    );
  }
};

// 팔로워 목록 조회
export const getFollowers = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [follows, total] = await Promise.all([
      prisma.follow.findMany({
        where: { followingId: userId },
        include: {
          follower: {
            select: {
              id: true,
              nickname: true,
              church: true,
              profileImage: true,
              currentStreak: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.follow.count({ where: { followingId: userId } }),
    ]);

    // 맞팔 여부 확인
    const followersWithMutual = await Promise.all(
      follows.map(async (f) => {
        const reverseFollow = await prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: userId,
              followingId: f.followerId,
            },
          },
        });

        return {
          userId: f.follower.id,
          nickname: f.follower.nickname,
          church: f.follower.church,
          profileImage: f.follower.profileImage,
          isMutual: !!reverseFollow,
          currentStreak: f.follower.currentStreak,
          followedAt: f.createdAt,
        };
      })
    );

    return res.json(
      successResponse({
        followers: followersWithMutual,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get followers error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '팔로워 목록 조회 중 오류가 발생했습니다')
    );
  }
};

// 맞팔 목록 조회
export const getMutualFollows = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    // 맞팔 사용자 조회 (서로 팔로우)
    const mutualUsers = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT 
        u.id, u.nickname, u.church, u.profile_image, u.current_streak,
        f1.created_at as followed_at
      FROM users u
      INNER JOIN follows f1 ON (
        (f1.follower_id = ${userId} AND f1.following_id = u.id)
      )
      INNER JOIN follows f2 ON (
        (f2.follower_id = u.id AND f2.following_id = ${userId})
      )
      ORDER BY f1.created_at DESC
      LIMIT ${limit} OFFSET ${skip}
    `;

    const total = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(DISTINCT u.id) as count
      FROM users u
      INNER JOIN follows f1 ON (
        (f1.follower_id = ${userId} AND f1.following_id = u.id)
      )
      INNER JOIN follows f2 ON (
        (f2.follower_id = u.id AND f2.following_id = ${userId})
      )
    `;

    return res.json(
      successResponse({
        mutual: mutualUsers.map((u) => ({
          userId: u.id,
          nickname: u.nickname,
          church: u.church,
          profileImage: u.profile_image,
          isMutual: true,
          currentStreak: u.current_streak,
          followedAt: u.followed_at,
        })),
        pagination: {
          page,
          limit,
          total: Number(total[0]?.count || 0),
          totalPages: Math.ceil(Number(total[0]?.count || 0) / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get mutual follows error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '맞팔 목록 조회 중 오류가 발생했습니다')
    );
  }
};