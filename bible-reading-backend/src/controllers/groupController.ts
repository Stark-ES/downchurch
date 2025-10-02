// src/controllers/groupController.ts
// 그룹/목장 컨트롤러

import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';
import { randomBytes } from 'crypto';

// 초대 코드 생성
function generateInviteCode(): string {
  return randomBytes(4).toString('hex').toUpperCase();
}

// 그룹 생성
export const createGroup = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { groupName, church, description, maxMembers, isPublic } = req.body;

    if (!groupName || groupName.length < 2 || groupName.length > 20) {
      return res.status(400).json(
        errorResponse('INVALID_GROUP_NAME', '그룹명은 2-20자여야 합니다')
      );
    }

    // 유니크한 초대 코드 생성
    let inviteCode = generateInviteCode();
    let codeExists = await prisma.group.findUnique({
      where: { inviteCode },
    });

    while (codeExists) {
      inviteCode = generateInviteCode();
      codeExists = await prisma.group.findUnique({
        where: { inviteCode },
      });
    }

    // 트랜잭션: 그룹 생성 + 생성자를 admin으로 추가
    const result = await prisma.$transaction(async (tx) => {
      const group = await tx.group.create({
        data: {
          groupName,
          church: church || null,
          description: description || null,
          createdBy: userId,
          maxMembers: maxMembers || 50,
          isPublic: isPublic || false,
          inviteCode,
        },
      });

      // 생성자를 관리자로 추가
      await tx.groupMember.create({
        data: {
          groupId: group.id,
          userId,
          role: 'admin',
        },
      });

      return group;
    });

    return res.status(201).json(
      successResponse(
        {
          groupId: result.id,
          groupName: result.groupName,
          church: result.church,
          inviteCode: result.inviteCode,
          createdBy: userId,
          createdAt: result.createdAt,
        },
        '그룹이 생성되었습니다'
      )
    );
  } catch (error) {
    console.error('Create group error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '그룹 생성 중 오류가 발생했습니다')
    );
  }
};

// 그룹 가입 (초대 코드)
export const joinGroup = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { inviteCode } = req.body;

    if (!inviteCode) {
      return res.status(400).json(
        errorResponse('INVITE_CODE_REQUIRED', '초대 코드를 입력해주세요')
      );
    }

    // 그룹 찾기
    const group = await prisma.group.findUnique({
      where: { inviteCode },
      include: {
        members: true,
      },
    });

    if (!group) {
      return res.status(404).json(
        errorResponse('INVALID_INVITE_CODE', '유효하지 않은 초대 코드입니다')
      );
    }

    // 이미 가입되어 있는지 확인
    const existingMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: group.id,
          userId,
        },
      },
    });

    if (existingMember) {
      return res.status(409).json(
        errorResponse('ALREADY_MEMBER', '이미 그룹에 가입되어 있습니다')
      );
    }

    // 정원 확인
    if (group.members.length >= group.maxMembers) {
      return res.status(400).json(
        errorResponse('GROUP_FULL', '그룹 정원이 초과되었습니다')
      );
    }

    // 멤버 추가
    const member = await prisma.groupMember.create({
      data: {
        groupId: group.id,
        userId,
        role: 'member',
      },
    });

    return res.status(201).json(
      successResponse(
        {
          groupId: group.id,
          groupName: group.groupName,
          role: member.role,
          joinedAt: member.joinedAt,
        },
        '그룹에 가입되었습니다'
      )
    );
  } catch (error) {
    console.error('Join group error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '그룹 가입 중 오류가 발생했습니다')
    );
  }
};

// 그룹 탈퇴
export const leaveGroup = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { groupId } = req.params;

    const member = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: parseInt(groupId),
          userId,
        },
      },
    });

    if (!member) {
      return res.status(404).json(
        errorResponse('NOT_GROUP_MEMBER', '그룹 멤버가 아닙니다')
      );
    }

    // 관리자가 마지막 멤버일 경우 그룹 삭제
    const group = await prisma.group.findUnique({
      where: { id: parseInt(groupId) },
      include: { members: true },
    });

    if (member.role === 'admin' && group?.members.length === 1) {
      await prisma.group.delete({
        where: { id: parseInt(groupId) },
      });
      return res.json(
        successResponse(null, '그룹에서 탈퇴하고 그룹이 삭제되었습니다')
      );
    }

    await prisma.groupMember.delete({
      where: {
        groupId_userId: {
          groupId: parseInt(groupId),
          userId,
        },
      },
    });

    return res.json(
      successResponse(null, '그룹에서 탈퇴했습니다')
    );
  } catch (error) {
    console.error('Leave group error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '그룹 탈퇴 중 오류가 발생했습니다')
    );
  }
};

// 그룹 상세 조회
export const getGroupDetail = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { groupId } = req.params;

    const group = await prisma.group.findUnique({
      where: { id: parseInt(groupId) },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                nickname: true,
                profileImage: true,
                currentStreak: true,
                totalDaysCompleted: true,
              },
            },
          },
        },
      },
    });

    if (!group) {
      return res.status(404).json(
        errorResponse('GROUP_NOT_FOUND', '그룹을 찾을 수 없습니다')
      );
    }

    // 내가 멤버인지 확인
    const myMembership = group.members.find((m) => m.userId === userId);

    // 그룹 통계 계산
    const avgProgress = group.members.length > 0
      ? group.members.reduce((sum, m) => sum + m.user.totalDaysCompleted, 0) / group.members.length
      : 0;

    const activeThisWeek = group.members.filter((m) => m.user.currentStreak > 0).length;

    return res.json(
      successResponse({
        groupId: group.id,
        groupName: group.groupName,
        church: group.church,
        description: group.description,
        groupImage: group.groupImage,
        memberCount: group.members.length,
        maxMembers: group.maxMembers,
        isPublic: group.isPublic,
        isMember: !!myMembership,
        role: myMembership?.role || null,
        stats: {
          averageProgress: Math.round(avgProgress * 10) / 10,
          activeThisWeek,
        },
        createdAt: group.createdAt,
      })
    );
  } catch (error) {
    console.error('Get group detail error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '그룹 조회 중 오류가 발생했습니다')
    );
  }
};

// 그룹 멤버 목록
export const getGroupMembers = async (req: AuthRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [members, total] = await Promise.all([
      prisma.groupMember.findMany({
        where: { groupId: parseInt(groupId) },
        include: {
          user: {
            select: {
              id: true,
              nickname: true,
              profileImage: true,
              currentStreak: true,
              totalDaysCompleted: true,
            },
          },
        },
        orderBy: [
          { role: 'desc' }, // admin이 먼저
          { joinedAt: 'asc' },
        ],
        skip,
        take: limit,
      }),
      prisma.groupMember.count({ where: { groupId: parseInt(groupId) } }),
    ]);

    const membersWithProgress = members.map((m) => ({
      userId: m.user.id,
      nickname: m.user.nickname,
      profileImage: m.user.profileImage,
      role: m.role,
      currentStreak: m.user.currentStreak,
      progressPercentage: Math.round((m.user.totalDaysCompleted / 90) * 100 * 10) / 10,
      joinedAt: m.joinedAt,
    }));

    return res.json(
      successResponse({
        members: membersWithProgress,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get group members error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '멤버 목록 조회 중 오류가 발생했습니다')
    );
  }
};

// 그룹 피드 (공유된 묵상록/큐티)
export const getGroupFeed = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { groupId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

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

    // 그룹 멤버들의 ID 조회
    const members = await prisma.groupMember.findMany({
      where: { groupId: parseInt(groupId) },
      select: { userId: true },
    });

    const memberIds = members.map((m) => m.userId);

    // 묵상록 + 큐티 조회 (group visibility)
    const [reflections, qts] = await Promise.all([
      prisma.reflection.findMany({
        where: {
          userId: { in: memberIds },
          visibility: 'group',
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
        orderBy: { createdAt: 'desc' },
        take: limit / 2,
        skip: skip / 2,
      }),
      prisma.qT.findMany({
        where: {
          userId: { in: memberIds },
          visibility: 'group',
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
        orderBy: { createdAt: 'desc' },
        take: limit / 2,
        skip: skip / 2,
      }),
    ]);

    // 통합 피드 생성
    const feed = [
      ...reflections.map((r) => ({
        type: 'reflection',
        id: r.id,
        user: r.user,
        dayNumber: r.dayNumber,
        content: r.content.substring(0, 100) + '...',
        likesCount: r.likesCount,
        commentsCount: r.commentsCount,
        createdAt: r.createdAt,
      })),
      ...qts.map((q) => ({
        type: 'qt',
        id: q.id,
        user: q.user,
        dayNumber: q.dayNumber,
        content: q.sayBackDecision.substring(0, 100) + '...',
        likesCount: q.likesCount,
        commentsCount: q.commentsCount,
        createdAt: q.createdAt,
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return res.json(
      successResponse({
        feed: feed.slice(0, limit),
        pagination: {
          page,
          limit,
          total: reflections.length + qts.length,
        },
      })
    );
  } catch (error) {
    console.error('Get group feed error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '그룹 피드 조회 중 오류가 발생했습니다')
    );
  }
};

// 멤버 강퇴 (관리자 전용)
export const kickMember = async (req: AuthRequest, res: Response) => {
  try {
    const myUserId = req.user!.userId;
    const { groupId, userId } = req.params;
    const targetUserId = parseInt(userId);

    // 내가 관리자인지 확인
    const myMembership = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: parseInt(groupId),
          userId: myUserId,
        },
      },
    });

    if (!myMembership || myMembership.role !== 'admin') {
      return res.status(403).json(
        errorResponse('NOT_GROUP_ADMIN', '관리자만 멤버를 강퇴할 수 있습니다')
      );
    }

    // 대상 멤버 확인
    const targetMembership = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: parseInt(groupId),
          userId: targetUserId,
        },
      },
    });

    if (!targetMembership) {
      return res.status(404).json(
        errorResponse('MEMBER_NOT_FOUND', '해당 멤버를 찾을 수 없습니다')
      );
    }

    // 관리자는 강퇴 불가
    if (targetMembership.role === 'admin') {
      return res.status(400).json(
        errorResponse('CANNOT_KICK_ADMIN', '관리자는 강퇴할 수 없습니다')
      );
    }

    await prisma.groupMember.delete({
      where: {
        groupId_userId: {
          groupId: parseInt(groupId),
          userId: targetUserId,
        },
      },
    });

    return res.json(
      successResponse(null, '멤버가 강퇴되었습니다')
    );
  } catch (error) {
    console.error('Kick member error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '멤버 강퇴 중 오류가 발생했습니다')
    );
  }
};

// 내가 속한 그룹 목록
export const getMyGroups = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const memberships = await prisma.groupMember.findMany({
      where: { userId },
      include: {
        group: {
          include: {
            members: {
              select: { userId: true },
            },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    const groups = memberships.map((m) => ({
      groupId: m.group.id,
      groupName: m.group.groupName,
      church: m.group.church,
      groupImage: m.group.groupImage,
      memberCount: m.group.members.length,
      maxMembers: m.group.maxMembers,
      role: m.role,
      joinedAt: m.joinedAt,
    }));

    return res.json(
      successResponse({ groups })
    );
  } catch (error) {
    console.error('Get my groups error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '그룹 목록 조회 중 오류가 발생했습니다')
    );
  }
};