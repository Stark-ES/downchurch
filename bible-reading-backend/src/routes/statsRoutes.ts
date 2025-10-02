// ============================================
// FILE: src/routes/statsRoutes.ts
// 통계 라우트
// ============================================
import { Router } from 'express';
import * as statsController from '../controllers/statsController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// GET /api/stats/me - 내 통계
router.get('/me', statsController.getMyStats);

// GET /api/stats/group/:groupId - 그룹 통계
router.get('/group/:groupId', statsController.getGroupStats);

export default router;
