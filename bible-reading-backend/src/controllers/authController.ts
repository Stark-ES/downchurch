// ============================================
// FILE: src/controllers/authController.ts
// 인증 컨트롤러 (완전판)
// ============================================
import { Request, Response } from 'express';
import prisma from '../config/database';
import { hashPin, comparePin } from '../utils/bcrypt';
import { generateToken } from '../utils/jwt';
import { successResponse, errorResponse } from '../utils/response';

// 회원가입
export const signup = async (req: Request, res: Response) => {
  try {
    const { nickname, church, groupName, pin } = req.body;
    
    // 닉네임 중복 확인
    const existingUser = await prisma.user.findUnique({
      where: { nickname },
    });
    
    if (existingUser) {
      return res.status(409).json(
        errorResponse('NICKNAME_ALREADY_EXISTS', '이미 사용 중인 닉네임입니다')
      );
    }
    
    // PIN 해싱
    const pinHash = await hashPin(pin);
    
    // 사용자 생성
    const user = await prisma.user.create({
      data: {
        nickname,
        church,
        groupName: groupName || null,
        pinHash,
      },
      select: {
        id: true,
        nickname: true,
        church: true,
        groupName: true,
        createdAt: true,
      },
    });
    
    // JWT 토큰 생성
    const token = generateToken({
      userId: user.id,
      nickname: user.nickname,
    });
    
    return res.status(201).json(
      successResponse(
        {
          user: {
            userId: user.id,
            nickname: user.nickname,
            church: user.church,
            groupName: user.groupName,
            createdAt: user.createdAt,
          },
          token,
        },
        '회원가입이 완료되었습니다'
      )
    );
  } catch (error) {
    console.error('Signup error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '회원가입 중 오류가 발생했습니다')
    );
  }
};

// 닉네임 중복 확인
export const checkNickname = async (req: Request, res: Response) => {
  try {
    const { nickname } = req.query;
    
    if (!nickname || typeof nickname !== 'string') {
      return res.status(400).json(
        errorResponse('INVALID_PARAMETER', '닉네임을 입력해주세요')
      );
    }
    
    const user = await prisma.user.findUnique({
      where: { nickname },
    });
    
    const available = !user;
    
    return res.json(
      successResponse(
        { available },
        available ? '사용 가능한 닉네임입니다' : '이미 사용 중인 닉네임입니다'
      )
    );
  } catch (error) {
    console.error('Check nickname error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '닉네임 확인 중 오류가 발생했습니다')
    );
  }
};

// 로그인
export const login = async (req: Request, res: Response) => {
  try {
    const { nickname, church, pin } = req.body;
    
    // 사용자 조회
    const user = await prisma.user.findFirst({
      where: {
        nickname,
        church,
      },
    });
    
    if (!user) {
      return res.status(401).json(
        errorResponse('INVALID_CREDENTIALS', '닉네임, 교회명 또는 PIN이 올바르지 않습니다')
      );
    }
    
    // PIN 확인
    const isValidPin = await comparePin(pin, user.pinHash);
    
    if (!isValidPin) {
      return res.status(401).json(
        errorResponse('INVALID_CREDENTIALS', '닉네임, 교회명 또는 PIN이 올바르지 않습니다')
      );
    }
    
    // 마지막 로그인 시간 업데이트
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });
    
    // JWT 토큰 생성
    const token = generateToken({
      userId: user.id,
      nickname: user.nickname,
    });
    
    return res.json(
      successResponse(
        {
          user: {
            userId: user.id,
            nickname: user.nickname,
            church: user.church,
            profileImage: user.profileImage,
            level: user.level,
            totalXp: user.totalXp,
            currentStreak: user.currentStreak,
          },
          token,
        },
        '로그인되었습니다'
      )
    );
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '로그인 중 오류가 발생했습니다')
    );
  }
};

// PIN 재설정
export const resetPin = async (req: Request, res: Response) => {
  try {
    const { nickname, church, newPin } = req.body;
    
    // 사용자 확인
    const user = await prisma.user.findFirst({
      where: { nickname, church },
    });
    
    if (!user) {
      return res.status(404).json(
        errorResponse('USER_NOT_FOUND', '사용자를 찾을 수 없습니다')
      );
    }
    
    // 새 PIN 해싱 및 업데이트
    const newPinHash = await hashPin(newPin);
    
    await prisma.user.update({
      where: { id: user.id },
      data: { pinHash: newPinHash },
    });
    
    return res.json(
      successResponse(null, 'PIN이 재설정되었습니다')
    );
  } catch (error) {
    console.error('Reset PIN error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', 'PIN 재설정 중 오류가 발생했습니다')
    );
  }
};