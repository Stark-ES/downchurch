// src/controllers/userController.ts
// 사용자 컨트롤러

import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';
import { hashPin } from '../utils/bcrypt';

// 내 프로필 조회
export const getMyProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nickname: true,
        church: true,
        groupName: true,
        profileImage: true,
        level: true,
        totalXp: true,
        currentStreak: true,
        maxStreak: true,
        totalDaysCompleted: true,
        defaultBibleVersion: true,
        fontSize: true,
        theme: true,
        notificationEnabled: true,
        notificationTime: true,
      },
    });

    if (!user) {
      return res.status(404).json(
        errorResponse('USER_NOT_FOUND', '사용자를 찾을 수 없습니다')
      );
    }

    const progressPercentage = Math.round((user.totalDaysCompleted / 90) * 100 * 10) / 10;

    return res.json(
      successResponse({
        userId: user.id,
        nickname: user.nickname,
        church: user.church,
        groupName: user.groupName,
        profileImage: user.profileImage,
        level: user.level,
        totalXp: user.totalXp,
        currentStreak: user.currentStreak,
        maxStreak: user.maxStreak,
        totalDaysCompleted: user.totalDaysCompleted,
        progressPercentage,
        settings: {
          defaultBibleVersion: user.defaultBibleVersion,
          fontSize: user.fontSize,
          theme: user.theme,
          notificationEnabled: user.notificationEnabled,
          notificationTime: user.notificationTime,
        },
      })
    );
  } catch (error) {
    console.error('Get my profile error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '프로필 조회 중 오류가 발생했습니다')
    );
  }
};

// 프로필 수정
export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { nickname, church, groupName } = req.body;

    // 닉네임 변경 시 중복 확인
    if (nickname) {
      const existing = await prisma.user.findFirst({
        where: {
          nickname,
          id: { not: userId },
        },
      });

      if (existing) {
        return res.status(409).json(
          errorResponse('NICKNAME_ALREADY_EXISTS', '이미 사용 중인 닉네임입니다')
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        nickname: nickname || undefined,
        church: church || undefined,
        groupName: groupName !== undefined ? groupName : undefined,
      },
      select: {
        id: true,
        nickname: true,
        church: true,
        groupName: true,
        profileImage: true,
      },
    });

    return res.json(
      successResponse(updated, '프로필이 수정되었습니다')
    );
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '프로필 수정 중 오류가 발생했습니다')
    );
  }
};

// 설정 변경
export const updateSettings = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const {
      defaultBibleVersion,
      fontSize,
      theme,
      notificationEnabled,
      notificationTime,
    } = req.body;

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        defaultBibleVersion: defaultBibleVersion || undefined,
        fontSize: fontSize || undefined,
        theme: theme || undefined,
        notificationEnabled: notificationEnabled !== undefined ? notificationEnabled : undefined,
        notificationTime: notificationTime || undefined,
      },
      select: {
        defaultBibleVersion: true,
        fontSize: true,
        theme: true,
        notificationEnabled: true,
        notificationTime: true,
      },
    });

    return res.json(
      successResponse(updated, '설정이 변경되었습니다')
    );
  } catch (error) {
    console.error('Update settings error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '설정 변경 중 오류가 발생했습니다')
    );
  }
};

// PIN 변경
export const changePin = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { newPin } = req.body;

    if (!newPin || !/^\d{4}$/.test(newPin)) {
      return res.status(400).json(
        errorResponse('INVALID_PIN', 'PIN은 4자리 숫자여야 합니다')
      );
    }

    const newPinHash = await hashPin(newPin);

    await prisma.user.update({
      where: { id: userId },
      data: { pinHash: newPinHash },
    });

    return res.json(
      successResponse(null, 'PIN이 변경되었습니다')
    );
  } catch (error) {
    console.error('Change PIN error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', 'PIN 변경 중 오류가 발생했습니다')
    );
  }
};

// 다른 사용자 프로필 조회
export const getUserProfile = async (req: AuthRequest, res: Response) => {
  try {
    const myUserId = req.user!.userId;
    const { userId } = req.params;
    const targetUserId = parseInt(userId);

    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        nickname: true,
        church: true,
        profileImage: true,
        level: true,
        totalDaysCompleted: true,
        currentStreak: true,
      },
    });

    if (!user) {
      return res.status(404).json(
        errorResponse('USER_NOT_FOUND', '사용자를 찾을 수 없습니다')
      );
    }

    // 팔로우 관계 확인
    const [isFollowing, isFollower] = await Promise.all([
      prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: myUserId,
            followingId: targetUserId,
          },
        },
      }),
      prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: targetUserId,
            followingId: myUserId,
          },
        },
      }),
    ]);

    const isMutual = !!isFollowing && !!isFollower;

    return res.json(
      successResponse({
        userId: user.id,
        nickname: user.nickname,
        church: user.church,
        profileImage: user.profileImage,
        level: user.level,
        isFollowing: !!isFollowing,
        isFollower: !!isFollower,
        isMutual,
        stats: {
          totalDaysCompleted: user.totalDaysCompleted,
          currentStreak: user.currentStreak,
        },
      })
    );
  } catch (error) {
    console.error('Get user profile error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '프로필 조회 중 오류가 발생했습니다')
    );
  }
};

// 사용자 검색
export const searchUsers = async (req: AuthRequest, res: Response) => {
  try {
    const { q, church } = req.query;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    if (!q || typeof q !== 'string') {
      return res.status(400).json(
        errorResponse('INVALID_QUERY', '검색어를 입력해주세요')
      );
    }

    const whereClause: any = {
      nickname: {
        contains: q,
        mode: 'insensitive',
      },
    };

    if (church && typeof church === 'string') {
      whereClause.church = church;
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          nickname: true,
          church: true,
          profileImage: true,
          level: true,
          currentStreak: true,
        },
        orderBy: { nickname: 'asc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where: whereClause }),
    ]);

    return res.json(
      successResponse({
        users,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Search users error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '사용자 검색 중 오류가 발생했습니다')
    );
  }
};

// 계정 탈퇴
export const deleteAccount = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { pin } = req.body;

    if (!pin) {
      return res.status(400).json(
        errorResponse('PIN_REQUIRED', 'PIN을 입력해주세요')
      );
    }

    // PIN 확인
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json(
        errorResponse('USER_NOT_FOUND', '사용자를 찾을 수 없습니다')
      );
    }

    const { comparePin } = await import('../utils/bcrypt');
    const isValidPin = await comparePin(pin, user.pinHash);

    if (!isValidPin) {
      return res.status(401).json(
        errorResponse('INVALID_PIN', 'PIN이 올바르지 않습니다')
      );
    }

    // 사용자 삭제 (CASCADE로 관련 데이터 자동 삭제)
    await prisma.user.delete({
      where: { id: userId },
    });

    return res.json(
      successResponse(null, '계정이 탈퇴되었습니다')
    );
  } catch (error) {
    console.error('Delete account error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '계정 탈퇴 중 오류가 발생했습니다')
    );
  }
};