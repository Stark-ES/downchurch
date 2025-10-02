// ============================================
// FILE: src/routes/readingRoutes.ts
// 통독 라우트
// ============================================
import { Router } from 'express';
import * as readingController from '../controllers/readingController';
import { authenticate } from '../middleware/auth';

const router = Router();

// 모든 라우트에 인증 필요
router.use(authenticate);

// GET /api/reading/day/:dayNumber - 통독 본문 조회
router.get('/day/:dayNumber', readingController.getDayReading);

// GET /api/reading/progress - 진행 현황 조회
router.get('/progress', readingController.getProgress);

// POST /api/reading/highlights - 하이라이트 추가
router.post('/highlights', readingController.addHighlight);

// DELETE /api/reading/highlights/:highlightId - 하이라이트 삭제
router.delete('/highlights/:highlightId', readingController.deleteHighlight);

// GET /api/reading/day/:dayNumber/highlights - 특정 날짜 하이라이트
router.get('/day/:dayNumber/highlights', readingController.getDayHighlights);

export default router;