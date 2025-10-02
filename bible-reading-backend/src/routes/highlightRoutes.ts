import { Router } from 'express';
import * as highlightController from '../controllers/highlightController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.post('/', highlightController.addHighlight);
router.delete('/:highlightId', highlightController.deleteHighlight);

export default router;