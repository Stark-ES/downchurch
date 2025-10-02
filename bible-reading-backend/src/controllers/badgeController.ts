import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';

export const getMyBadges = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    
    const badges = await prisma.badge.findMany({
      where: { userId },
      orderBy: { earnedAt: 'desc' },
    });
    
    return res.json(successResponse({ badges }));
  } catch (error) {
    console.error('Get badges error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '배지 조회 중 오류가 발생했습니다')
    );
  }
};