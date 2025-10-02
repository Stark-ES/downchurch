// ============================================
// FILE: src/services/badgeService.ts
// 배지 자동 부여 서비스
// ============================================
import prisma from '../config/database';
import { XP_SOURCES } from '../utils/xp';

// 배지 부여
export const awardBadge = async (userId: number, badgeType: string): Promise<void> => {
  try {
    // 이미 가지고 있는지 확인
    const existing = await prisma.badge.findUnique({
      where: {
        userId_badgeType: {
          userId,
          badgeType,
        },
      },
    });

    if (existing) {
      return; // 이미 가지고 있으면 중복 지급 안함
    }

    await prisma.badge.create({
      data: {
        userId,
        badgeType,
      },
    });

    // 알림 생성
    const badgeInfo: Record<string, string> = {
      first_reading: '첫 통독 배지',
      streak_7: '7일 연속 배지',
      streak_30: '30일 연속 배지',
      complete_90: '90일 완주 배지',
      reading_100: '100일 통독 배지',
      year_streak: '1년 연속 배지',
    };

    await prisma.notification.create({
      data: {
        userId,
        type: 'badge',
        title: '🎖️ 새로운 배지 획득!',
        message: `축하합니다! ${badgeInfo[badgeType] || badgeType}를 획득했습니다!`,
        data: {
          badgeType,
        },
      },
    });

    console.log(`Badge awarded: ${badgeType} to user ${userId}`);
  } catch (error) {
    console.error('Award badge error:', error);
  }
};

// 배지 조건 체크 (통독 완료 시 호출)
export const checkBadgeConditions = async (userId: number): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        totalDaysCompleted: true,
        currentStreak: true,
      },
    });

    if (!user) return;

    // 첫 통독 배지
    if (user.totalDaysCompleted === 1) {
      await awardBadge(userId, 'first_reading');
    }

    // 7일 연속 배지
    if (user.currentStreak === 7) {
      await awardBadge(userId, 'streak_7');
    }

    // 30일 연속 배지
    if (user.currentStreak === 30) {
      await awardBadge(userId, 'streak_30');
    }

    // 90일 완주 배지
    if (user.totalDaysCompleted === 90) {
      await awardBadge(userId, 'complete_90');

      // 90일 완주 보너스 XP
      await prisma.experience.create({
        data: {
          userId,
          xpAmount: XP_SOURCES.COMPLETE_90,
          source: 'complete_90',
          description: '90일 완주 달성',
        },
      });

      await prisma.user.update({
        where: { id: userId },
        data: {
          totalXp: { increment: XP_SOURCES.COMPLETE_90 },
        },
      });
    }

    // 100일 통독 배지
    if (user.totalDaysCompleted === 100) {
      await awardBadge(userId, 'reading_100');
    }

    // 365일 연속 배지
    if (user.currentStreak === 365) {
      await awardBadge(userId, 'year_streak');
    }
  } catch (error) {
    console.error('Check badge conditions error:', error);
  }
};