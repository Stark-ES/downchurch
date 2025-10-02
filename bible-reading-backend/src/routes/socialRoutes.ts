// ============================================
// FILE: src/routes/socialRoutes.ts
// 소셜 라우트 (댓글/좋아요)
// ============================================
import { Router } from 'express';
import * as socialController from '../controllers/socialController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// 좋아요
router.post('/likes', socialController.addLike);
router.delete('/likes', socialController.removeLike);

// 댓글
router.post('/comments', socialController.createComment);
router.put('/comments/:commentId', socialController.updateComment);
router.delete('/comments/:commentId', socialController.deleteComment);
router.get('/comments', socialController.getComments);

export default router;