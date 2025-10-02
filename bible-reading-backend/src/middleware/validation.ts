// ============================================
// FILE: src/middleware/validation.ts
// 입력값 검증 미들웨어
// ============================================
import { Request, Response, NextFunction } from 'express';
import { Schema } from 'joi';
import { errorResponse } from '../utils/response';

export const validate = (schema: Schema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));
      
      return res.status(400).json(
        errorResponse('VALIDATION_ERROR', '입력값이 올바르지 않습니다', errors)
      );
    }
    
    next();
  };
};