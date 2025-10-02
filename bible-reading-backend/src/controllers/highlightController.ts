import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';

export const addHighlight = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { dayNumber, text, color, positionStart, positionEnd } = req.body;
    
    const count = await prisma.highlight.count({
      where: { userId, dayNumber },
    });
    
    if (count >= 5) {
      return res.status(400).json(
        errorResponse('HIGHLIGHT_LIMIT_EXCEEDED', '하이라이트는 날짜당 최대 5개까지 가능합니다')
      );
    }
    
    const highlight = await prisma.highlight.create({
      data: {
        userId,
        dayNumber,
        highlightedText: text,
        color,
        positionStart,
        positionEnd,
      },
    });
    
    return res.status(201).json(
      successResponse(highlight, '하이라이트가 추가되었습니다')
    );
  } catch (error) {
    console.error('Add highlight error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '하이라이트 추가 중 오류가 발생했습니다')
    );
  }
};

export const deleteHighlight = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { highlightId } = req.params;
    
    const highlight = await prisma.highlight.findUnique({
      where: { id: parseInt(highlightId) },
    });
    
    if (!highlight || highlight.userId !== userId) {
      return res.status(404).json(
        errorResponse('HIGHLIGHT_NOT_FOUND', '하이라이트를 찾을 수 없습니다')
      );
    }
    
    await prisma.highlight.delete({
      where: { id: parseInt(highlightId) },
    });
    
    return res.json(successResponse(null, '하이라이트가 삭제되었습니다'));
  } catch (error) {
    console.error('Delete highlight error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '하이라이트 삭제 중 오류가 발생했습니다')
    );
  }
};