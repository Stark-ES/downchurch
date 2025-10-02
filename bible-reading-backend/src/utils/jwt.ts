// ============================================
// FILE: src/utils/jwt.ts
// JWT 토큰 유틸리티
// ============================================
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';

interface JwtPayload {
  userId: number;
  nickname: string;
}

export const generateToken = (payload: JwtPayload): string => {
  return jwt.sign(payload, ENV.JWT_SECRET, {
    expiresIn: ENV.JWT_EXPIRES_IN,
  } as jwt.SignOptions);
};

export const verifyToken = (token: string): JwtPayload => {
  try {
    return jwt.verify(token, ENV.JWT_SECRET) as JwtPayload;
  } catch (error) {
    throw new Error('TOKEN_INVALID');
  }
};