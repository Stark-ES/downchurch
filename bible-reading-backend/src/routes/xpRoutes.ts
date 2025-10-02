// ============================================
// FILE: src/routes/xpRoutes.ts
// 경험치/배지 라우트
// ============================================
import { Router } from 'express';
import * as xpController from '../controllers/xpController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// GET /api/xp/history - 경험치 내역
router.get('/history', xpController.getXPHistory);

// GET /api/xp/badges - 내 배지 목록
router.get('/badges', xpController.getMyBadges);

// GET /api/xp/leaderboard - 리더보드
router.get('/leaderboard', xpController.getLeaderboard);

export default router;
