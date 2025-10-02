// ============================================
// FILE: src/routes/groupRoutes.ts
// 그룹 라우트
// ============================================
import { Router } from 'express';
import * as groupController from '../controllers/groupController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.post('/', groupController.createGroup);
router.post('/join', groupController.joinGroup);
router.get('/me', groupController.getMyGroups);
router.get('/:groupId', groupController.getGroupDetail);
router.get('/:groupId/members', groupController.getGroupMembers);
router.get('/:groupId/feed', groupController.getGroupFeed);
router.delete('/:groupId/leave', groupController.leaveGroup);
router.delete('/:groupId/members/:userId', groupController.kickMember);

export default router;