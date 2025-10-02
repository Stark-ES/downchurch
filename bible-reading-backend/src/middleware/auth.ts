// ============================================
// FILE: src/middleware/auth.ts
// JWT 인증 미들웨어
// ============================================
import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { errorResponse } from '../utils/response';

export interface AuthRequest extends Request {
  user?: {
    userId: number;
    nickname: string;
  };
}

export const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json(
        errorResponse('UNAUTHORIZED', '인증이 필요합니다')
      );
    }
    
    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    
    req.user = {
      userId: payload.userId,
      nickname: payload.nickname,
    };
    
    next();
  } catch (error) {
    return res.status(401).json(
      errorResponse('TOKEN_INVALID', '유효하지 않은 토큰입니다')
    );
  }
};