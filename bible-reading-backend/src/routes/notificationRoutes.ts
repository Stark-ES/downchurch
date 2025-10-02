// ============================================
// FILE: src/routes/notificationRoutes.ts
// 알림 라우트
// ============================================
import { Router } from 'express';
import * as notificationController from '../controllers/notificationController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// GET /api/notifications - 알림 목록
router.get('/', notificationController.getNotifications);

// PATCH /api/notifications/:notificationId/read - 알림 읽음 처리
router.patch('/:notificationId/read', notificationController.markAsRead);

// PATCH /api/notifications/read-all - 모든 알림 읽음
router.patch('/read-all', notificationController.markAllAsRead);

// DELETE /api/notifications/:notificationId - 알림 삭제
router.delete('/:notificationId', notificationController.deleteNotification);

export default router;