import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';
import { XP_SOURCES, calculateLevel } from '../utils/xp';

// 큐티 작성
export const createQT = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const {
      dayNumber,
      prayStart,
      readCompleted,
      sinToConfess,
      promiseToClaim,
      exampleToFollow,
      commandToObey,
      knowledgeOfGod,
      sayBackDecision,
      prayEnd,
      visibility,
    } = req.body;

    // SPECK 중 최소 1개 필수 확인
    const speckCount = [sinToConfess, promiseToClaim, exampleToFollow, commandToObey, knowledgeOfGod]
      .filter(item => item && item.trim()).length;

    if (speckCount === 0) {
      return res.status(400).json(
        errorResponse('SPECK_REQUIRED', 'SPECK 묵상 중 최소 1개를 작성해주세요')
      );
    }

    // 트랜잭션: 큐티 생성 + XP 추가
    const result = await prisma.$transaction(async (tx) => {
      const qt = await tx.qT.create({
        data: {
          userId,
          dayNumber,
          prayStart: prayStart || null,
          readCompleted,
          sinToConfess: sinToConfess || null,
          promiseToClaim: promiseToClaim || null,
          exampleToFollow: exampleToFollow || null,
          commandToObey: commandToObey || null,
          knowledgeOfGod: knowledgeOfGod || null,
          sayBackDecision,
          prayEnd: prayEnd || null,
          visibility: visibility || 'private',
        },
      });

      // XP 추가
      await tx.experience.create({
        data: {
          userId,
          xpAmount: XP_SOURCES.QT,
          source: 'qt',
          description: '큐티 작성',
        },
      });

      // 사용자 통계 업데이트
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { totalXp: true },
      });

      const newTotalXp = (user?.totalXp || 0) + XP_SOURCES.QT;
      const newLevel = calculateLevel(newTotalXp);

      await tx.user.update({
        where: { id: userId },
        data: {
          totalXp: newTotalXp,
          level: newLevel,
        },
      });

      return { qt, xpEarned: XP_SOURCES.QT };
    });

    return res.status(201).json(
      successResponse({
        qtId: result.qt.id,
        userId: result.qt.userId,
        dayNumber: result.qt.dayNumber,
        createdAt: result.qt.createdAt,
        xpEarned: result.xpEarned,
      }, `큐티가 작성되었습니다. +${result.xpEarned} XP`)
    );
  } catch (error) {
    console.error('Create QT error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '큐티 작성 중 오류가 발생했습니다')
    );
  }
};

// 내 큐티 목록
export const getMyQTs = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [qts, total] = await Promise.all([
      prisma.qT.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.qT.count({ where: { userId } }),
    ]);

    return res.json(
      successResponse({
        qts: qts.map(q => ({
          qtId: q.id,
          dayNumber: q.dayNumber,
          sayBackDecision: q.sayBackDecision.substring(0, 100) + '...',
          createdAt: q.createdAt,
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
    console.error('Get my QTs error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '큐티 목록 조회 중 오류가 발생했습니다')
    );
  }
};

// 큐티 상세
export const getQTDetail = async (req: AuthRequest, res: Response) => {
  try {
    const { qtId } = req.params;
    const qt = await prisma.qT.findUnique({
      where: { id: parseInt(qtId) },
    });

    if (!qt) {
      return res.status(404).json(
        errorResponse('QT_NOT_FOUND', '큐티를 찾을 수 없습니다')
      );
    }

    return res.json(successResponse(qt));
  } catch (error) {
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '조회 실패')
    );
  }
};

// 큐티 수정
export const updateQT = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { qtId } = req.params;

    const qt = await prisma.qT.findUnique({
      where: { id: parseInt(qtId) },
    });

    if (!qt) {
      return res.status(404).json(
        errorResponse('QT_NOT_FOUND', '큐티를 찾을 수 없습니다')
      );
    }

    if (qt.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '권한 없음')
      );
    }

    const updated = await prisma.qT.update({
      where: { id: parseInt(qtId) },
      data: req.body,
    });

    return res.json(
      successResponse({ qtId: updated.id, updatedAt: updated.updatedAt }, '수정 완료')
    );
  } catch (error) {
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '수정 실패')
    );
  }
};

// 큐티 삭제
export const deleteQT = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { qtId } = req.params;

    const qt = await prisma.qT.findUnique({
      where: { id: parseInt(qtId) },
    });

    if (!qt) {
      return res.status(404).json(
        errorResponse('QT_NOT_FOUND', '큐티를 찾을 수 없습니다')
      );
    }

    if (qt.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '권한 없음')
      );
    }

    await prisma.qT.delete({
      where: { id: parseInt(qtId) },
    });

    return res.json(
      successResponse(null, '삭제 완료')
    );
  } catch (error) {
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '삭제 실패')
    );
  }
};

// 큐티 피드
export const getQTFeed = async (req: AuthRequest, res: Response) => {
  return res.status(501).json(errorResponse('NOT_IMPLEMENTED', '준비중입니다'));
};