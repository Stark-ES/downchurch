// src/controllers/xpController.ts
// 경험치 및 배지 컨트롤러

import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';
import { getNextLevelXp } from '../utils/xp';

// 경험치 내역 조회
export const getXPHistory = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [history, total, user] = await Promise.all([
      prisma.experience.findMany({
        where: { userId },
        orderBy: { earnedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.experience.count({ where: { userId } }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { totalXp: true, level: true },
      }),
    ]);

    const nextLevelXp = getNextLevelXp(user?.level || 1);

    return res.json(
      successResponse({
        totalXp: user?.totalXp || 0,
        level: user?.level || 1,
        nextLevelXp,
        xpToNextLevel: nextLevelXp - (user?.totalXp || 0),
        history: history.map((xp) => ({
          xpId: xp.id,
          xpAmount: xp.xpAmount,
          source: xp.source,
          description: xp.description,
          earnedAt: xp.earnedAt,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get XP history error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '경험치 내역 조회 중 오류가 발생했습니다')
    );
  }
};

// 내 배지 목록 조회
export const getMyBadges = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const badges = await prisma.badge.findMany({
      where: { userId },
      orderBy: { earnedAt: 'desc' },
    });

    // 배지 정보 매핑
    const badgeInfo: Record<string, { title: string; description: string; icon: string }> = {
      first_reading: {
        title: '첫 통독',
        description: '첫 번째 통독을 완료했습니다',
        icon: '📖',
      },
      streak_7: {
        title: '7일 연속',
        description: '7일 연속 통독을 달성했습니다',
        icon: '🔥',
      },
      streak_30: {
        title: '30일 연속',
        description: '30일 연속 통독을 달성했습니다',
        icon: '⭐',
      },
      complete_90: {
        title: '90일 완주',
        description: '90일 성경통독을 완료했습니다',
        icon: '🏆',
      },
      reading_100: {
        title: '100일 통독',
        description: '총 100일 통독을 달성했습니다',
        icon: '💯',
      },
      year_streak: {
        title: '1년 연속',
        description: '1년 연속 통독을 달성했습니다',
        icon: '👑',
      },
    };

    return res.json(
      successResponse({
        badges: badges.map((b) => ({
          badgeId: b.id,
          badgeType: b.badgeType,
          title: badgeInfo[b.badgeType]?.title || b.badgeType,
          description: badgeInfo[b.badgeType]?.description || '',
          icon: badgeInfo[b.badgeType]?.icon || '🎖️',
          earnedAt: b.earnedAt,
        })),
      })
    );
  } catch (error) {
    console.error('Get my badges error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '배지 조회 중 오류가 발생했습니다')
    );
  }
};

// 리더보드 (경험치 순위)
export const getLeaderboard = async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          nickname: true,
          church: true,
          profileImage: true,
          totalXp: true,
          level: true,
          currentStreak: true,
        },
        orderBy: { totalXp: 'desc' },
        skip,
        take: limit,
      }),
      prisma.user.count(),
    ]);

    const leaderboard = users.map((user, index) => ({
      rank: skip + index + 1,
      userId: user.id,
      nickname: user.nickname,
      church: user.church,
      profileImage: user.profileImage,
      totalXp: user.totalXp,
      level: user.level,
      currentStreak: user.currentStreak,
    }));

    return res.json(
      successResponse({
        leaderboard,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get leaderboard error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '리더보드 조회 중 오류가 발생했습니다')
    );
  }
};