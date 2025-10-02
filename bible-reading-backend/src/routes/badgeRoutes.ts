import { Router } from 'express';
import * as badgeController from '../controllers/badgeController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/me', badgeController.getMyBadges);

export default router;