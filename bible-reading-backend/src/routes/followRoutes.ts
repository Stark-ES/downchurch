// ============================================
// FILE: src/routes/followRoutes.ts
// 팔로우 라우트
// ============================================
import { Router } from 'express';
import * as followController from '../controllers/followController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.post('/:userId', followController.followUser);
router.delete('/:userId', followController.unfollowUser);
router.get('/following', followController.getFollowing);
router.get('/followers', followController.getFollowers);
router.get('/mutual', followController.getMutualFollows);

export default router;