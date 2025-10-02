// ============================================
// FILE: src/routes/reflectionRoutes.ts
// 묵상록 라우트
// ============================================
import { Router } from 'express';
import * as reflectionController from '../controllers/reflectionController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { reflectionSchema } from '../utils/validators';

const router = Router();

router.use(authenticate);

// POST /api/reflections - 묵상록 작성
router.post('/', validate(reflectionSchema), reflectionController.createReflection);

// PUT /api/reflections/:reflectionId - 묵상록 수정
router.put('/:reflectionId', reflectionController.updateReflection);

// DELETE /api/reflections/:reflectionId - 묵상록 삭제
router.delete('/:reflectionId', reflectionController.deleteReflection);

// GET /api/reflections/me - 내 묵상록 목록
router.get('/me', reflectionController.getMyReflections);

// GET /api/reflections/feed - 묵상록 피드
router.get('/feed', reflectionController.getReflectionFeed);

// GET /api/reflections/:reflectionId - 묵상록 상세
router.get('/:reflectionId', reflectionController.getReflectionDetail);

export default router;