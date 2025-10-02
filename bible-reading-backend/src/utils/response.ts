// ============================================
// FILE: src/utils/response.ts
// 통일된 응답 포맷
// ============================================
export const successResponse = (data: any, message: string = 'Success') => {
  return {
    success: true,
    data,
    message,
  };
};

export const errorResponse = (code: string, message: string, details?: any) => {
  return {
    success: false,
    error: {
      code,
      message,
      details,
    },
  };
};
