// ============================================
// FILE: src/utils/xp.ts
// 경험치 계산 로직
// ============================================
export const XP_SOURCES = {
  REFLECTION: 10,
  QT: 15,
  STREAK_7: 50,
  STREAK_30: 200,
  COMPLETE_90: 1000,
};

export const calculateLevel = (totalXp: number): number => {
  if (totalXp < 100) return 1;
  if (totalXp < 300) return 2;
  if (totalXp < 600) return 3;
  if (totalXp < 1000) return 4;
  return 5;
};

export const getNextLevelXp = (currentLevel: number): number => {
  const thresholds = [0, 100, 300, 600, 1000, Infinity];
  return thresholds[currentLevel] || Infinity;
};