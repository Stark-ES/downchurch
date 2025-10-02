// ============================================
// FILE: src/routes/authRoutes.ts
// 인증 라우트
// ============================================
import { Router } from 'express';
import * as authController from '../controllers/authController';
import { validate } from '../middleware/validation';
import { signupSchema, loginSchema } from '../utils/validators';

const router = Router();

// POST /api/auth/signup - 회원가입
router.post('/signup', validate(signupSchema), authController.signup);

// GET /api/auth/check-nickname - 닉네임 중복 확인
router.get('/check-nickname', authController.checkNickname);

// POST /api/auth/login - 로그인
router.post('/login', validate(loginSchema), authController.login);

// POST /api/auth/reset-pin - PIN 재설정
router.post('/reset-pin', authController.resetPin);

export default router;