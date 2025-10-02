// ============================================
// FILE: src/config/database.ts
// Prisma 클라이언트 설정
// ============================================
import { PrismaClient } from '@prisma/client';
import { ENV } from './env';

const prisma = new PrismaClient({
  log: ENV.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

export default prisma;