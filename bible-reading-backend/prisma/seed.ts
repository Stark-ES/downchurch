// ============================================
// FILE: prisma/seed.ts
// 데이터베이스 시드 (초기 데이터)
// ============================================
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // 1. 테스트 사용자 생성
  const testUserPin = await bcrypt.hash('1234', 10);
  
  const testUser = await prisma.user.upsert({
    where: { nickname: '테스트1' },
    update: {},
    create: {
      nickname: '테스트1',
      church: '테스트교회',
      groupName: '테스트목장',
      pinHash: testUserPin,
      totalXp: 150,
      level: 2,
      currentStreak: 7,
      maxStreak: 7,
      totalDaysCompleted: 15,
    },
  });

  console.log('✅ Test user created:', testUser.nickname);

  // 2. 성경 본문 샘플 데이터 (Day 1-3)
  const bibleContents = [
    {
      dayNumber: 1,
      version: '개역개정',
      scriptureReference: '창세기 1-3장',
      bookName: '창세기',
      chapter: 1,
      textContent: `1장
1 태초에 하나님이 천지를 창조하시니라
2 땅이 혼돈하고 공허하며 흑암이 깊음 위에 있고 하나님의 영은 수면 위에 운행하시니라
3 하나님이 이르시되 빛이 있으라 하시니 빛이 있었고
4 빛이 하나님이 보시기에 좋았더라 하나님이 빛과 어둠을 나누사
5 하나님이 빛을 낮이라 부르시고 어둠을 밤이라 부르시니라 저녁이 되고 아침이 되니 이는 첫째 날이니라
(이하 생략)`,
    },
    {
      dayNumber: 1,
      version: 'NIV',
      scriptureReference: 'Genesis 1-3',
      bookName: 'Genesis',
      chapter: 1,
      textContent: `Chapter 1
1 In the beginning God created the heavens and the earth.
2 Now the earth was formless and empty, darkness was over the surface of the deep, and the Spirit of God was hovering over the waters.
3 And God said, "Let there be light," and there was light.
4 God saw that the light was good, and he separated the light from the darkness.
5 God called the light "day," and the darkness he called "night." And there was evening, and there was morning—the first day.
(continued...)`,
    },
    {
      dayNumber: 16,
      version: 'RNKSV',
      scriptureReference: '신명기 3장',
      bookName: '신명기',
      chapter: 3,
      textContent: `1 "그 다음에 우리는 방향을 바꾸어서 바산 길로 올라갔습니다. 그러나 바산 왕 옥이 우리를 맞아 싸우려고, 자기의 군대를 모두 거느리고 에드레이로 나왔습니다. 
2 그 때에 주님께서 나에게 말씀하시기를 '그를 두려워하지 말아라. 내가 그와 그의 온 군대와 그의 땅을 너의 손에 넘겼으니, 전에 헤스본에 사는 아모리 왕 시혼을 무찌른 것처럼 그를 무찌르라' 하셨습니다.
3 주 우리의 하나님은 바산 왕 옥과 그의 백성을 모두 우리 손에 넘겨 주셨으므로, 우리는 그들을 한 사람도 남김없이 처죽였습니다.
(계속...)`,
    },
  ];

  for (const content of bibleContents) {
    await prisma.bibleContent.upsert({
      where: {
        dayNumber_version: {
          dayNumber: content.dayNumber,
          version: content.version,
        },
      },
      update: {},
      create: content,
    });
  }

  console.log('✅ Bible content seeded (Day 1, 16)');

  // 3. 테스트 사용자 진행상황
  for (let day = 1; day <= 15; day++) {
    await prisma.userProgress.upsert({
      where: {
        userId_dayNumber: {
          userId: testUser.id,
          dayNumber: day,
        },
      },
      update: {},
      create: {
        userId: testUser.id,
        dayNumber: day,
        isCompleted: true,
        completedAt: new Date(Date.now() - (15 - day) * 24 * 60 * 60 * 1000),
      },
    });
  }

  console.log('✅ Test user progress created (Day 1-15)');

  // 4. 샘플 묵상록
  await prisma.reflection.upsert({
    where: {
      userId_dayNumber: {
        userId: testUser.id,
        dayNumber: 1,
      },
    },
    update: {},
    create: {
      userId: testUser.id,
      dayNumber: 1,
      favoriteVerse: '태초에 하나님이 천지를 창조하시니라',
      content: '하나님의 창조 능력과 질서를 보며 나의 삶도 하나님의 말씀으로 새롭게 창조되기를 기도합니다.',
      visibility: 'private',
    },
  });

  console.log('✅ Sample reflection created');

  // 5. 경험치 기록
  await prisma.experience.create({
    data: {
      userId: testUser.id,
      xpAmount: 10,
      source: 'reflection',
      description: '묵상록 작성',
    },
  });

  await prisma.experience.create({
    data: {
      userId: testUser.id,
      xpAmount: 50,
      source: 'streak_7',
      description: '7일 연속 달성',
    },
  });

  console.log('✅ Experience records created');

  // 6. 샘플 배지
  await prisma.badge.create({
    data: {
      userId: testUser.id,
      badgeType: 'first_reading',
    },
  });

  await prisma.badge.create({
    data: {
      userId: testUser.id,
      badgeType: 'streak_7',
    },
  });

  console.log('✅ Sample badges created');

  console.log('🎉 Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });