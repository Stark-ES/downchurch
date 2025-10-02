import { Router } from 'express';
import * as qtController from '../controllers/qtController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.post('/', qtController.createQT);
router.put('/:qtId', qtController.updateQT);
router.delete('/:qtId', qtController.deleteQT);
router.get('/me', qtController.getMyQTs);
router.get('/feed', qtController.getQTFeed);
router.get('/:qtId', qtController.getQTDetail);

export default router;