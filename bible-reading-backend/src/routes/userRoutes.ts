// ============================================
// FILE: src/routes/userRoutes.ts
// 사용자 라우트
// ============================================
import { Router } from 'express';
import * as userController from '../controllers/userController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/me', userController.getMyProfile);
router.put('/me', userController.updateProfile);
router.patch('/me/settings', userController.updateSettings);
router.patch('/me/pin', userController.changePin);
router.delete('/me', userController.deleteAccount);
router.get('/search', userController.searchUsers);
router.get('/:userId', userController.getUserProfile);

export default router;