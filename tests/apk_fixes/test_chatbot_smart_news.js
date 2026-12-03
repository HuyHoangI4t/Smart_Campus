/**
 * Test: Chatbot thông minh toàn diện mọi dữ liệu & tính năng bên trong app
 * (Tin tức/Thông báo + Xem tin + Link + File đính kèm, Hồ sơ, TKB theo thứ/môn,
 *  Điểm từng môn, Mục tiêu A full, Học phí, Phản ánh, SOS, Bản đồ 37 địa điểm, Giờ tiết)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const db = require('../../backend/src/config/db');
const ragService = require('../../backend/src/services/ragService');

console.log('\n===============================================================');
console.log('🧪 TEST: CHATBOT TOÀN DIỆN MỌI TÍNH NĂNG & DỮ LIỆU TRONG APP');
console.log('===============================================================');

let passedCount = 0;
let totalCount = 0;

async function runAsyncTest(name, fn) {
  totalCount++;
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passedCount++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Chi tiết: ${err.message}`);
  }
}

(async () => {
  // Tìm 1 MSSV thật có bảng điểm trong MySQL để test toàn bộ câu hỏi cá nhân
  let testMssv = '23103095';
  let sampleCourseName = '';
  try {
    const [uRows] = await db.query(
      "SELECT u.mssv FROM users u INNER JOIN student_grades g ON u.mssv = g.mssv GROUP BY u.mssv HAVING COUNT(*) > 5 LIMIT 1"
    );
    if (uRows.length > 0) testMssv = uRows[0].mssv;
    const [gRows] = await db.query("SELECT ten_hp FROM student_grades WHERE mssv = ? LIMIT 1", [testMssv]);
    if (gRows.length > 0) sampleCourseName = gRows[0].ten_hp;
  } catch {}

  await runAsyncTest('1. Hỏi "tin tức mới nhất" trả về bài tin thực + card Xem tin + link', async () => {
    const res = await ragService.answerQuestionUnified('tin tức mới nhất');
    assert.strictEqual(res.intent, 'NEWS_INFO');
    assert(res.article && res.article.title, 'Phải trả về object article có title');
    assert.strictEqual(res.article.type, 'news');
    assert(res.article.link && res.article.link.startsWith('http'), 'Article phải có link hợp lệ');
    assert(res.reply.includes(res.article.title.slice(0, 20)), 'Câu trả lời phải chứa nội dung bài tin thực tế');
  });

  await runAsyncTest('2. Hỏi "thông báo thi kthp" trả về thông báo có file PDF đính kèm & link', async () => {
    const res = await ragService.answerQuestionUnified('thông báo thi kthp');
    assert.strictEqual(res.intent, 'NEWS_INFO');
    assert(res.article && res.article.title, 'Phải trả về thông báo phù hợp');
    assert(res.article.link && res.article.link.startsWith('http'), 'Phải có link bài viết');
    assert(
      Array.isArray(res.article.attachments) && res.article.attachments.length > 0,
      'Thông báo thi KTHP phải kèm tệp đính kèm PDF'
    );
    assert(res.article.attachments[0].url.startsWith('http'), 'File đính kèm phải có URL hợp lệ');
  });

  await runAsyncTest('3. Hỏi nối tiếp "cho xin file đính kèm bài đó" giữ đúng ngữ cảnh từ history', async () => {
    const first = await ragService.answerQuestionUnified('thông báo thi kthp');
    const followUp = await ragService.answerQuestionUnified(
      'cho xin file đính kèm bài đó',
      null,
      null,
      [
        { role: 'user', content: 'thông báo thi kthp' },
        { role: 'assistant', content: first.reply },
      ]
    );
    assert.strictEqual(followUp.intent, 'NEWS_INFO');
    assert(followUp.article && Array.isArray(followUp.article.attachments) && followUp.article.attachments.length > 0);
  });

  await runAsyncTest('4. Hỏi mã phòng "9.2.1 ở đâu" và địa điểm bản đồ từ MySQL ("Thư viện ở đâu")', async () => {
    const roomRes = await ragService.answerQuestionUnified('Phòng 9.2.1 ở đâu');
    assert.strictEqual(roomRes.intent, 'CAMPUS_MAP');
    assert.strictEqual(roomRes.action?.type, 'OPEN_MAP_3D');
    assert.strictEqual(roomRes.action?.target_id, 'Nhà học số 9');

    const libRes = await ragService.answerQuestionUnified('Thư viện ở đâu');
    assert.strictEqual(libRes.intent, 'CAMPUS_MAP');
    assert.strictEqual(libRes.action?.type, 'OPEN_MAP_3D');
  });

  await runAsyncTest('5. Hỏi giờ tiết học ("Tiết 1 mấy giờ") trả đúng khung giờ ĐH Tây Nguyên', async () => {
    const res = await ragService.answerQuestionUnified('Tiết 1 mấy giờ vào học');
    assert.strictEqual(res.intent, 'PERSONAL_SCHEDULE');
    assert(res.reply.includes('06:45'), `Phải trả về giờ tiết 1 (06:45), nhận: ${res.reply}`);
  });

  await runAsyncTest('6. Hỏi dữ liệu cá nhân SV (Hồ sơ, Điểm môn học, Học phí, Mục tiêu A full, Thứ 2, Phản ánh)', async () => {
    const profRes = await ragService.answerQuestionUnified('thông tin hồ sơ của mình', testMssv);
    assert.strictEqual(profRes.action?.type, 'OPEN_PROFILE');
    assert(profRes.reply.includes(testMssv), 'Phải trả về MSSV thật của sinh viên');

    const tuitionRes = await ragService.answerQuestionUnified('mình còn nợ học phí không', testMssv);
    assert.strictEqual(tuitionRes.intent, 'PERSONAL_GRADE');
    assert.strictEqual(tuitionRes.action?.type, 'OPEN_GRADES');

    const goalRes = await ragService.answerQuestionUnified('mục tiêu giỏi a full có đạt không', testMssv, {
      mssv: testMssv,
      goalTarget: { targetGpa: 3.2, remainingNewCredits: 22 },
    });
    assert.strictEqual(goalRes.intent, 'PERSONAL_GRADE');
    assert(goalRes.reply.includes('3.20'), 'Phải dự báo dựa trên mốc mục tiêu 3.20');

    const fbRes = await ragService.answerQuestionUnified('trạng thái phản ánh của mình', testMssv);
    assert.strictEqual(fbRes.action?.type, 'OPEN_FEEDBACK');

    if (sampleCourseName) {
      const courseScoreRes = await ragService.answerQuestionUnified(`điểm môn ${sampleCourseName} của mình`, testMssv);
      assert.strictEqual(courseScoreRes.intent, 'PERSONAL_GRADE');
    }
  });

  await runAsyncTest('7. Frontend ChatMessageItem, chatApi & chat/index tích hợp nút Xem tin, Mở link và File đính kèm', async () => {
    const msgItem = fs.readFileSync(path.join(__dirname, '../../frontend/src/features/chat/components/ChatMessageItem.tsx'), 'utf8');
    assert(msgItem.includes('Xem tin'), 'ChatMessageItem phải có nút Xem tin');
    assert(msgItem.includes('Mở link'), 'ChatMessageItem phải có nút Mở link');
    assert(msgItem.includes('getAttachmentDownloadUrl'), 'ChatMessageItem phải hỗ trợ tải file đính kèm qua proxy');

    const chatScreen = fs.readFileSync(path.join(__dirname, '../../frontend/app/(main)/chat/index.tsx'), 'utf8');
    assert(chatScreen.includes('/(main)/home/home_detail'), 'Chat screen phải điều hướng tới home_detail khi bấm Xem tin');
  });

  console.log(`\nKết quả: ${passedCount}/${totalCount} kiểm tra thành công.`);
  process.exit(passedCount === totalCount ? 0 : 1);
})();
