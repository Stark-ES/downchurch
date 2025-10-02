// ============================================
// FILE: src/config/env.ts
// 환경 변수 설정 + 검증
// ============================================
import dotenv from 'dotenv';
dotenv.config();

export const ENV = {
  PORT: process.env.PORT || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL || '',
  JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key-change-this' as string,
  JWT_EXPIRES_IN: '7d' as string,
  BCRYPT_ROUNDS: 10,
  
  // AWS S3 (선택)
  AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID || '',
  AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || '',
  AWS_S3_BUCKET: process.env.AWS_S3_BUCKET || '',
  AWS_REGION: process.env.AWS_REGION || 'ap-northeast-2',
};

// 환경 변수 검증
export const validateEnv = () => {
  if (!ENV.DATABASE_URL) {
    throw new Error('❌ DATABASE_URL is required in .env file');
  }

  if (!ENV.JWT_SECRET || ENV.JWT_SECRET === 'your-secret-key-change-this') {
    console.warn('⚠️  WARNING: Please set a secure JWT_SECRET in production!');
    if (ENV.NODE_ENV === 'production') {
      throw new Error('❌ JWT_SECRET must be changed in production');
    }
  }

  console.log('✅ Environment variables validated');
};