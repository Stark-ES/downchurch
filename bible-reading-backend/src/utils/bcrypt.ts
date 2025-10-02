// ============================================
// FILE: src/utils/bcrypt.ts
// PIN 해싱 유틸리티
// ============================================
import bcrypt from 'bcrypt';
import { ENV } from '../config/env';

export const hashPin = async (pin: string): Promise<string> => {
  return await bcrypt.hash(pin, ENV.BCRYPT_ROUNDS);
};

export const comparePin = async (pin: string, hash: string): Promise<boolean> => {
  return await bcrypt.compare(pin, hash);
};