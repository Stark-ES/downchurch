const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth'); // docx 읽기용

const DOCS_FOLDER = './docs';
const OUTPUT_FILE = './scripts/bible-content.csv';

async function convertDocs() {
  let csv = 'dayNumber,version,scriptureReference,bookName,chapter,textContent,youtubeUrl,part\n';

  for (let day = 1; day <= 68; day++) {
    const fileName = `구약68-${day}.쉬운 통통 ${day}일.docx`;
    const filePath = path.join(DOCS_FOLDER, fileName);
    
    if (fs.existsSync(filePath)) {
      try {
        // .docx 파일 읽기
        const result = await mammoth.extractRawText({ path: filePath });
        const content = result.value;
        
        // 유튜브 링크 추출
        const youtubeMatch = content.match(/https:\/\/youtu\.be\/[^\s]+/);
        const youtubeUrl = youtubeMatch ? youtubeMatch[0] : '';
        
        // Part 추출
        const partMatch = content.match(/Part \d+[^\n]+/);
        const part = partMatch ? partMatch[0].trim() : '';
        
        // 본문 정리
        const textContent = content.trim();
        
        // scriptureReference 추출
        const refMatch = textContent.match(/창세기 \d+장/);
        const scriptureReference = refMatch ? refMatch[0] : `Day ${day}`;
        
        const escapedText = textContent.replace(/"/g, '""');
        csv += `${day},"쉬운성경","${scriptureReference}","창세기",1,"${escapedText}","${youtubeUrl}","${part}"\n`;
        
        console.log(`✅ Day ${day} 완료`);
      } catch (err) {
        console.log(`❌ Day ${day} 오류:`, err.message);
      }
    } else {
      console.log(`⚠️ Day ${day} 파일 없음: ${filePath}`);
    }
  }

  fs.writeFileSync(OUTPUT_FILE, csv, 'utf8');
  console.log(`\n🎉 완료!`);
}

convertDocs();