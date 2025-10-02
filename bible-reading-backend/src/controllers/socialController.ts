// src/controllers/socialController.ts
// 댓글/좋아요 컨트롤러

import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';

// 좋아요 추가
export const addLike = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { targetType, targetId } = req.body;

    // targetType 검증
    if (!['reflection', 'qt'].includes(targetType)) {
      return res.status(400).json(
        errorResponse('INVALID_TARGET_TYPE', 'targetType은 reflection 또는 qt여야 합니다')
      );
    }

    // 대상 존재 확인
    if (targetType === 'reflection') {
      const reflection = await prisma.reflection.findUnique({
        where: { id: targetId },
      });
      if (!reflection) {
        return res.status(404).json(
          errorResponse('REFLECTION_NOT_FOUND', '묵상록을 찾을 수 없습니다')
        );
      }
    } else {
      const qt = await prisma.qT.findUnique({
        where: { id: targetId },
      });
      if (!qt) {
        return res.status(404).json(
          errorResponse('QT_NOT_FOUND', '큐티를 찾을 수 없습니다')
        );
      }
    }

    // 이미 좋아요했는지 확인
    const existing = await prisma.like.findUnique({
      where: {
        targetType_targetId_userId: {
          targetType,
          targetId,
          userId,
        },
      },
    });

    if (existing) {
      return res.status(409).json(
        errorResponse('ALREADY_LIKED', '이미 좋아요한 게시물입니다')
      );
    }

    // 트랜잭션: 좋아요 추가 + 카운트 증가
    const result = await prisma.$transaction(async (tx) => {
      const like = await tx.like.create({
        data: {
          targetType,
          targetId,
          userId,
        },
      });

      // 좋아요 카운트 증가
      if (targetType === 'reflection') {
        await tx.reflection.update({
          where: { id: targetId },
          data: { likesCount: { increment: 1 } },
        });
      } else {
        await tx.qT.update({
          where: { id: targetId },
          data: { likesCount: { increment: 1 } },
        });
      }

      return like;
    });

    return res.status(201).json(
      successResponse(
        {
          likeId: result.id,
          targetType: result.targetType,
          targetId: result.targetId,
          createdAt: result.createdAt,
        },
        '좋아요를 추가했습니다'
      )
    );
  } catch (error) {
    console.error('Add like error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '좋아요 추가 중 오류가 발생했습니다')
    );
  }
};

// 좋아요 취소
export const removeLike = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { targetType, targetId } = req.body;

    const like = await prisma.like.findUnique({
      where: {
        targetType_targetId_userId: {
          targetType,
          targetId,
          userId,
        },
      },
    });

    if (!like) {
      return res.status(404).json(
        errorResponse('LIKE_NOT_FOUND', '좋아요를 찾을 수 없습니다')
      );
    }

    // 트랜잭션: 좋아요 삭제 + 카운트 감소
    await prisma.$transaction(async (tx) => {
      await tx.like.delete({
        where: {
          targetType_targetId_userId: {
            targetType,
            targetId,
            userId,
          },
        },
      });

      // 좋아요 카운트 감소
      if (targetType === 'reflection') {
        await tx.reflection.update({
          where: { id: targetId },
          data: { likesCount: { decrement: 1 } },
        });
      } else {
        await tx.qT.update({
          where: { id: targetId },
          data: { likesCount: { decrement: 1 } },
        });
      }
    });

    return res.json(
      successResponse(null, '좋아요를 취소했습니다')
    );
  } catch (error) {
    console.error('Remove like error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '좋아요 취소 중 오류가 발생했습니다')
    );
  }
};

// 댓글 작성
export const createComment = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { targetType, targetId, content } = req.body;

    // targetType 검증
    if (!['reflection', 'qt'].includes(targetType)) {
      return res.status(400).json(
        errorResponse('INVALID_TARGET_TYPE', 'targetType은 reflection 또는 qt여야 합니다')
      );
    }

    // 내용 검증
    if (!content || content.trim().length === 0) {
      return res.status(400).json(
        errorResponse('CONTENT_REQUIRED', '댓글 내용을 입력해주세요')
      );
    }

    // 대상 존재 확인 및 작성자 정보 가져오기
    let targetOwnerId: number;
    if (targetType === 'reflection') {
      const reflection = await prisma.reflection.findUnique({
        where: { id: targetId },
        select: { userId: true },
      });
      if (!reflection) {
        return res.status(404).json(
          errorResponse('REFLECTION_NOT_FOUND', '묵상록을 찾을 수 없습니다')
        );
      }
      targetOwnerId = reflection.userId;
    } else {
      const qt = await prisma.qT.findUnique({
        where: { id: targetId },
        select: { userId: true },
      });
      if (!qt) {
        return res.status(404).json(
          errorResponse('QT_NOT_FOUND', '큐티를 찾을 수 없습니다')
        );
      }
      targetOwnerId = qt.userId;
    }

    // 트랜잭션: 댓글 작성 + 카운트 증가 + 알림 생성
    const result = await prisma.$transaction(async (tx) => {
      const comment = await tx.comment.create({
        data: {
          targetType,
          targetId,
          userId,
          content: content.trim(),
        },
        include: {
          user: {
            select: {
              id: true,
              nickname: true,
              profileImage: true,
            },
          },
        },
      });

      // 댓글 카운트 증가
      if (targetType === 'reflection') {
        await tx.reflection.update({
          where: { id: targetId },
          data: { commentsCount: { increment: 1 } },
        });
      } else {
        await tx.qT.update({
          where: { id: targetId },
          data: { commentsCount: { increment: 1 } },
        });
      }

      // 작성자에게 알림 (자기 자신 제외)
      if (userId !== targetOwnerId) {
        await tx.notification.create({
          data: {
            userId: targetOwnerId,
            type: 'comment',
            title: '새 댓글',
            message: `${req.user!.nickname}님이 회원님의 ${targetType === 'reflection' ? '묵상록' : '큐티'}에 댓글을 남겼습니다`,
            data: {
              commentId: comment.id,
              targetType,
              targetId,
            },
          },
        });
      }

      return comment;
    });

    return res.status(201).json(
      successResponse(
        {
          commentId: result.id,
          targetType: result.targetType,
          targetId: result.targetId,
          userId: result.userId,
          content: result.content,
          user: result.user,
          createdAt: result.createdAt,
        },
        '댓글이 작성되었습니다'
      )
    );
  } catch (error) {
    console.error('Create comment error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '댓글 작성 중 오류가 발생했습니다')
    );
  }
};

// 댓글 수정
export const updateComment = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { commentId } = req.params;
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json(
        errorResponse('CONTENT_REQUIRED', '댓글 내용을 입력해주세요')
      );
    }

    const comment = await prisma.comment.findUnique({
      where: { id: parseInt(commentId) },
    });

    if (!comment) {
      return res.status(404).json(
        errorResponse('COMMENT_NOT_FOUND', '댓글을 찾을 수 없습니다')
      );
    }

    if (comment.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '수정 권한이 없습니다')
      );
    }

    const updated = await prisma.comment.update({
      where: { id: parseInt(commentId) },
      data: {
        content: content.trim(),
      },
    });

    return res.json(
      successResponse(
        {
          commentId: updated.id,
          content: updated.content,
          updatedAt: updated.updatedAt,
        },
        '댓글이 수정되었습니다'
      )
    );
  } catch (error) {
    console.error('Update comment error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '댓글 수정 중 오류가 발생했습니다')
    );
  }
};

// 댓글 삭제
export const deleteComment = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { commentId } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id: parseInt(commentId) },
    });

    if (!comment) {
      return res.status(404).json(
        errorResponse('COMMENT_NOT_FOUND', '댓글을 찾을 수 없습니다')
      );
    }

    if (comment.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '삭제 권한이 없습니다')
      );
    }

    // 트랜잭션: 댓글 삭제 + 카운트 감소
    await prisma.$transaction(async (tx) => {
      await tx.comment.delete({
        where: { id: parseInt(commentId) },
      });

      // 댓글 카운트 감소
      if (comment.targetType === 'reflection') {
        await tx.reflection.update({
          where: { id: comment.targetId },
          data: { commentsCount: { decrement: 1 } },
        });
      } else {
        await tx.qT.update({
          where: { id: comment.targetId },
          data: { commentsCount: { decrement: 1 } },
        });
      }
    });

    return res.json(
      successResponse(null, '댓글이 삭제되었습니다')
    );
  } catch (error) {
    console.error('Delete comment error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '댓글 삭제 중 오류가 발생했습니다')
    );
  }
};

// 댓글 목록 조회
export const getComments = async (req: AuthRequest, res: Response) => {
  try {
    const { targetType, targetId } = req.query;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where: {
          targetType: targetType as string,
          targetId: parseInt(targetId as string),
        },
        include: {
          user: {
            select: {
              id: true,
              nickname: true,
              profileImage: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
      }),
      prisma.comment.count({
        where: {
          targetType: targetType as string,
          targetId: parseInt(targetId as string),
        },
      }),
    ]);

    return res.json(
      successResponse({
        comments: comments.map((c) => ({
          commentId: c.id,
          user: c.user,
          content: c.content,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get comments error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '댓글 조회 중 오류가 발생했습니다')
    );
  }
};