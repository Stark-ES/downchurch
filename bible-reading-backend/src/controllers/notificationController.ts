// ============================================
// FILE: src/controllers/notificationController.ts
// 알림 컨트롤러
// ============================================
import { Response } from 'express';
import prisma from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';

// 알림 목록 조회
export const getNotifications = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where: { userId } }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return res.json(
      successResponse({
        notifications: notifications.map((n) => ({
          notificationId: n.id,
          type: n.type,
          title: n.title,
          message: n.message,
          isRead: n.isRead,
          data: n.data,
          createdAt: n.createdAt,
        })),
        unreadCount,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    );
  } catch (error) {
    console.error('Get notifications error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '알림 조회 중 오류가 발생했습니다')
    );
  }
};

// 알림 읽음 처리
export const markAsRead = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { notificationId } = req.params;

    const notification = await prisma.notification.findUnique({
      where: { id: parseInt(notificationId) },
    });

    if (!notification) {
      return res.status(404).json(
        errorResponse('NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없습니다')
      );
    }

    if (notification.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '권한이 없습니다')
      );
    }

    await prisma.notification.update({
      where: { id: parseInt(notificationId) },
      data: { isRead: true },
    });

    return res.json(
      successResponse(null, '알림을 읽음 처리했습니다')
    );
  } catch (error) {
    console.error('Mark as read error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '알림 읽음 처리 중 오류가 발생했습니다')
    );
  }
};

// 모든 알림 읽음 처리
export const markAllAsRead = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    await prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: { isRead: true },
    });

    return res.json(
      successResponse(null, '모든 알림을 읽음 처리했습니다')
    );
  } catch (error) {
    console.error('Mark all as read error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '알림 읽음 처리 중 오류가 발생했습니다')
    );
  }
};

// 알림 삭제
export const deleteNotification = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { notificationId } = req.params;

    const notification = await prisma.notification.findUnique({
      where: { id: parseInt(notificationId) },
    });

    if (!notification) {
      return res.status(404).json(
        errorResponse('NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없습니다')
      );
    }

    if (notification.userId !== userId) {
      return res.status(403).json(
        errorResponse('FORBIDDEN', '권한이 없습니다')
      );
    }

    await prisma.notification.delete({
      where: { id: parseInt(notificationId) },
    });

    return res.json(
      successResponse(null, '알림이 삭제되었습니다')
    );
  } catch (error) {
    console.error('Delete notification error:', error);
    return res.status(500).json(
      errorResponse('INTERNAL_SERVER_ERROR', '알림 삭제 중 오류가 발생했습니다')
    );
  }
};
