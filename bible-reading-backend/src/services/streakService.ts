// ============================================
// FILE: src/services/streakService.ts
// 연속일수 계산 서비스
// ============================================
import prisma from '../config/database';
import { XP_SOURCES } from '../utils/xp';

// 연속일수 계산
export const calculateStreak = async (userId: number): Promise<number> => {
  try {
    // 완료한 날짜들을 최근순으로 조회
    const completedDays = await prisma.userProgress.findMany({
      where: {
        userId,
        isCompleted: true,
      },
      orderBy: {
        completedAt: 'desc',
      },
      select: {
        completedAt: true,
      },
    });

    if (completedDays.length === 0) {
      return 0;
    }

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 오늘 또는 어제부터 연속일수 계산
    let checkDate = new Date(today);
    const lastCompletedDate = new Date(completedDays[0].completedAt!);
    lastCompletedDate.setHours(0, 0, 0, 0);

    // 마지막 완료일이 오늘이나 어제가 아니면 연속일수 0
    const daysDiff = Math.floor((today.getTime() - lastCompletedDate.getTime()) / (1000 * 60 * 60 * 24));
    if (daysDiff > 1) {
      return 0;
    }

    // 연속일수 카운트
    for (const day of completedDays) {
      const completedDate = new Date(day.completedAt!);
      completedDate.setHours(0, 0, 0, 0);

      const diff = Math.floor((checkDate.getTime() - completedDate.getTime()) / (1000 * 60 * 60 * 24));

      if (diff === 0) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (diff === 1) {
        streak++;
        checkDate = new Date(completedDate);
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    return streak;
  } catch (error) {
    console.error('Calculate streak error:', error);
    return 0;
  }
};

// 모든 사용자의 연속일수 업데이트 (크론잡용)
export const updateAllStreaks = async (): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true },
    });

    for (const user of users) {
      const streak = await calculateStreak(user.id);
      const currentUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { currentStreak: true, maxStreak: true },
      });

      await prisma.user.update({
        where: { id: user.id },
        data: {
          currentStreak: streak,
          maxStreak: Math.max(streak, currentUser?.maxStreak || 0),
        },
      });
    }

    console.log('All streaks updated successfully');
  } catch (error) {
    console.error('Update all streaks error:', error);
  }
};

// 사용자 연속일수 체크 및 보너스 XP 지급
export const checkStreakBonuses = async (userId: number, newStreak: number): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { currentStreak: true, totalXp: true },
    });

    const oldStreak = user?.currentStreak || 0;

    // 7일 연속 달성 (이전에 7일 미만이었다면)
    if (newStreak === 7 && oldStreak < 7) {
      await prisma.experience.create({
        data: {
          userId,
          xpAmount: XP_SOURCES.STREAK_7,
          source: 'streak_7',
          description: '7일 연속 달성',
        },
      });

      await prisma.user.update({
        where: { id: userId },
        data: {
          totalXp: { increment: XP_SOURCES.STREAK_7 },
        },
      });
    }

    // 30일 연속 달성
    if (newStreak === 30 && oldStreak < 30) {
      await prisma.experience.create({
        data: {
          userId,
          xpAmount: XP_SOURCES.STREAK_30,
          source: 'streak_30',
          description: '30일 연속 달성',
        },
      });

      await prisma.user.update({
        where: { id: userId },
        data: {
          totalXp: { increment: XP_SOURCES.STREAK_30 },
        },
      });
    }
  } catch (error) {
    console.error('Check streak bonuses error:', error);
  }
};