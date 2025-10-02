// ============================================
// FILE: src/middleware/errorHandler.ts
// 전역 에러 핸들러
// ============================================
import { Request, Response, NextFunction } from 'express';
import { errorResponse } from '../utils/response';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error('Error:', err);
  
  // Prisma 에러 처리
  if (err.code === 'P2002') {
    return res.status(409).json(
      errorResponse('DUPLICATE_ENTRY', '이미 존재하는 데이터입니다')
    );
  }
  
  if (err.code === 'P2025') {
    return res.status(404).json(
      errorResponse('NOT_FOUND', '리소스를 찾을 수 없습니다')
    );
  }
  
  // 기본 에러
  return res.status(500).json(
    errorResponse('INTERNAL_SERVER_ERROR', '서버 오류가 발생했습니다')
  );
};