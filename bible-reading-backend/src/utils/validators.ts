// ============================================
// FILE: src/utils/validators.ts
// 입력값 검증 유틸리티
// ============================================
import Joi from 'joi';

export const signupSchema = Joi.object({
  nickname: Joi.string().min(2).max(10).required(),
  church: Joi.string().min(2).max(100).required(),
  groupName: Joi.string().max(100).optional().allow(''),
  pin: Joi.string().pattern(/^\d{4}$/).required()
    .messages({ 'string.pattern.base': 'PIN은 4자리 숫자여야 합니다' }),
  pinConfirm: Joi.string().valid(Joi.ref('pin')).required()
    .messages({ 'any.only': 'PIN이 일치하지 않습니다' }),
});

export const loginSchema = Joi.object({
  nickname: Joi.string().required(),
  church: Joi.string().required(),
  pin: Joi.string().pattern(/^\d{4}$/).required(),
});

export const reflectionSchema = Joi.object({
  dayNumber: Joi.number().min(1).max(90).required(),
  favoriteVerse: Joi.string().max(500).required(),
  content: Joi.string().max(2000).required(),
  visibility: Joi.string().valid('private', 'mutual', 'group', 'public').default('private'),
});

export const qtSchema = Joi.object({
  dayNumber: Joi.number().min(1).max(90).required(),
  prayStart: Joi.string().allow('').optional(),
  readCompleted: Joi.boolean().required(),
  sinToConfess: Joi.string().allow('').optional(),
  promiseToClaim: Joi.string().allow('').optional(),
  exampleToFollow: Joi.string().allow('').optional(),
  commandToObey: Joi.string().allow('').optional(),
  knowledgeOfGod: Joi.string().allow('').optional(),
  sayBackDecision: Joi.string().required(),
  prayEnd: Joi.string().allow('').optional(),
  visibility: Joi.string().valid('private', 'mutual', 'group', 'public').default('private'),
});