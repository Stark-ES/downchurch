import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function copyToNIV() {
  const contents = await prisma.bibleContent.findMany({
    where: { version: '쉬운성경' }
  });

  for (const content of contents) {
    await prisma.bibleContent.upsert({
      where: {
        dayNumber_version: {
          dayNumber: content.dayNumber,
          version: 'NIV'
        }
      },
      update: {},
      create: {
        dayNumber: content.dayNumber,
        version: 'NIV',
        scriptureReference: content.scriptureReference,
        bookName: content.bookName,
        chapter: content.chapter,
        textContent: content.textContent,
      }
    });
    console.log(`✅ Day ${content.dayNumber} NIV 복사 완료`);
  }
  
  console.log('🎉 완료!');
}

copyToNIV()
  .catch(console.error)
  .finally(() => prisma.$disconnect());