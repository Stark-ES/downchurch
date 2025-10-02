// ============================================
// FILE: src/controllers/readingController.ts
// 통독 컨트롤러 (완전판)
// ============================================
import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';

// 통독 본문 조회
export const getDayReading = async (req: AuthRequest, res: Response) => {
  try {
    const { dayNumber } = req.params;
    const { version } = req.query;
    const userId = req.user!.userId;
    
    const day = parseInt(dayNumber);
    
    if (day < 1 || day > 90) {
      return res.status(400).json(
        errorResponse('INVALID_DAY_NUMBER', '날짜는 1~90 사이여야 합니다')
      );
    }
    
    // 사용자 기본 번역본 조회
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { defaultBibleVersion: true },
    });
    
    const bibleVersion = (version as string) || user?.defaultBibleVersion || 'NIV';
    
    // 성경 본문 조회
    const bibleContent = await prisma.bibleContent.findUnique({
      where: {
        dayNumber_version: {
          dayNumber: day,
          version: bibleVersion,
        },
      },
    });
    
    if (!bibleContent) {
      return res.status(404).json(
        errorResponse('BIBLE_CONTENT_NOT_FOUND', '해당 날짜의 본문을 찾을 수 없습니다')
      );
    }
    
    // 진행 상황 조회
    const progress = await prisma.userProgress.findUnique({
      where: {
        userId_dayNumber: {
          userId,
          dayNumber: day,
        },
      },
    });
    
    // 하이라이트 조회
    const highlights = await prisma.highlight.findMany({
      where: {
        userId,
        dayNumber: day,
      },
      orderBy: { createdAt: 'asc' },
    });
    
    return res.json(
      successResponse({
        dayNumber: day,
        version: bibleVersion,
        scriptureReference: bibleContent.scriptureReference,
        bookName: bibleContent.bookName,
        chapter: bibleContent.chapter,
        textContent: bibleContent.textContent,
        isCompleted: progress?.isCompleted || false,
        completedAt: progress?.completedAt || null,
        highlights: highlights.map(h => ({
          highlightId: h.id,
          text: h.highlightedText,
          color: h.color,
          positionStart: h.positionStart,
          positionEnd: h.positionEnd,
        })),
      })
    );
  } catch (error) {
    console.error('Get day reading error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '본문 조회 중 오류가 발생했습니다')
    );
  }
};

// 통독 진행 현황 조회
export const getProgress = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    
    const progressList = await prisma.userProgress.findMany({
      where: {
        userId,
        isCompleted: true,
      },
      orderBy: { completedAt: 'desc' },
    });
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        totalDaysCompleted: true,
        currentStreak: true,
        maxStreak: true,
      },
    });
    
    const completedDays = progressList.length;
    const progressPercentage = Math.round((completedDays / 90) * 100 * 10) / 10;
    
    return res.json(
      successResponse({
        totalDays: 90,
        completedDays,
        progressPercentage,
        currentStreak: user?.currentStreak || 0,
        maxStreak: user?.maxStreak || 0,
        lastCompletedDay: progressList[0]?.dayNumber || null,
        lastCompletedAt: progressList[0]?.completedAt || null,
        completedDaysList: progressList.map(p => p.dayNumber).sort((a, b) => a - b),
      })
    );
  } catch (error) {
    console.error('Get progress error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '진행 현황 조회 중 오류가 발생했습니다')
    );
  }
};

// 하이라이트 추가
export const addHighlight = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { dayNumber, text, color, positionStart, positionEnd } = req.body;
    
    // 해당 날짜 하이라이트 개수 확인 (최대 5개)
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
      successResponse({
        highlightId: highlight.id,
        dayNumber: highlight.dayNumber,
        text: highlight.highlightedText,
        color: highlight.color,
        createdAt: highlight.createdAt,
      }, '하이라이트가 추가되었습니다')
    );
  } catch (error) {
    console.error('Add highlight error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '하이라이트 추가 중 오류가 발생했습니다')
    );
  }
};

// 하이라이트 삭제
export const deleteHighlight = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { highlightId } = req.params;
    
    const highlight = await prisma.highlight.findUnique({
      where: { id: parseInt(highlightId) },
    });
    
    if (!highlight) {
      return res.status(404).json(
        errorResponse('HIGHLIGHT_NOT_FOUND', '하이라이트를 찾을 수 없습니다')
      );
    }
    
    if (highlight.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '삭제 권한이 없습니다')
      );
    }
    
    await prisma.highlight.delete({
      where: { id: parseInt(highlightId) },
    });
    
    return res.json(
      successResponse(null, '하이라이트가 삭제되었습니다')
    );
  } catch (error) {
    console.error('Delete highlight error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '하이라이트 삭제 중 오류가 발생했습니다')
    );
  }
};

// 특정 날짜 하이라이트 목록
export const getDayHighlights = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { dayNumber } = req.params;
    
    const highlights = await prisma.highlight.findMany({
      where: {
        userId,
        dayNumber: parseInt(dayNumber),
      },
      orderBy: { createdAt: 'asc' },
    });
    
    return res.json(
      successResponse({
        dayNumber: parseInt(dayNumber),
        highlights: highlights.map(h => ({
          highlightId: h.id,
          text: h.highlightedText,
          color: h.color,
          positionStart: h.positionStart,
          positionEnd: h.positionEnd,
          createdAt: h.createdAt,
        })),
      })
    );
  } catch (error) {
    console.error('Get day highlights error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '하이라이트 조회 중 오류가 발생했습니다')
    );
  }
};