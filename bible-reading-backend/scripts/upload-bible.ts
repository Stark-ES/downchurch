import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as Papa from 'papaparse';

const prisma = new PrismaClient();

async function uploadBibleContent() {
  console.log('📖 성경 본문 업로드 시작...\n');

  const csvFile = fs.readFileSync('./scripts/bible-content.csv', 'utf8');
  
  const results = Papa.parse(csvFile, {
    header: true,
    skipEmptyLines: true,
  });

  let count = 0;
  
  for (const row of results.data as any[]) {
    try {
      await prisma.bibleContent.upsert({
        where: {
          dayNumber_version: {
            dayNumber: parseInt(row.dayNumber),
            version: row.version,
          },
        },
        update: {
          textContent: row.textContent,
        },
        create: {
        dayNumber: parseInt(row.dayNumber),
        version: row.version,
        scriptureReference: row.scriptureReference,
        bookName: row.bookName,
        chapter: parseInt(row.chapter) || 1,
        textContent: row.textContent,
        youtubeUrl: row.youtubeUrl || null,  // 이 줄 추가
        },
      });
      
      count++;
      console.log(`✅ Day ${row.dayNumber} 완료 (${count}/68)`);
    } catch (error) {
      console.error(`❌ Day ${row.dayNumber} 실패:`, error);
    }
  }

  console.log(`\n🎉 업로드 완료! 총 ${count}개 데이터`);
}

uploadBibleContent()
  .catch(console.error)
  .finally(() => prisma.$disconnect());