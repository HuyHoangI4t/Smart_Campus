/**
 * Test: Bộ tính & giả lập Mục tiêu GPA ("Giỏi / Xuất sắc / A full / Học cải thiện")
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ts = require('../../frontend/node_modules/typescript');

console.log('\n===============================================================');
console.log('🧪 TEST: MỤC TIÊU GPA & GIẢ LẬP "A FULL" / HỌC CẢI THIỆN');
console.log('===============================================================');

let passedCount = 0;
let totalCount = 0;

function runTest(name, fn) {
  totalCount++;
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passedCount++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Chi tiết: ${err.message}`);
  }
}

// Nạp trực tiếp code TypeScript thật từ gpaGoalCalculator.ts
const calcPath = path.join(__dirname, '../../frontend/src/features/grades/utils/gpaGoalCalculator.ts');
const tsSource = fs.readFileSync(calcPath, 'utf8');
const jsOutput = ts.transpileModule(tsSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const mod = { exports: {} };
vm.runInNewContext(jsOutput, { module: mod, exports: mod.exports, console });
const calc = mod.exports;

runTest('1. Sinh viên 108 TC tích lũy (GPA ~2.62), còn 22 TC: A full không đủ 3.20, cần gợi ý cải thiện F/D', () => {
  // 102 TC tính GPA: 30 TC A (120đ) + 33 TC B (99đ) + 21 TC C (42đ) + 12 TC D (12đ) + 6 TC F (0đ) => 273 / 102 = 2.676
  // Thực tế có 108 TC tích lũy (gồm 96 TC A/B/C/D đạt + 12 TC P điều kiện; 6 TC F không cộng vào tích lũy)
  const grades = [
    ...Array.from({ length: 10 }, (_, i) => ({ code: `A${i}`, name: `Môn A${i}`, credits: 3, grade10: 8.8, gradeLetter: 'A', semester: 'HK1' })),
    ...Array.from({ length: 11 }, (_, i) => ({ code: `B${i}`, name: `Môn B${i}`, credits: 3, grade10: 7.4, gradeLetter: 'B', semester: 'HK2' })),
    ...Array.from({ length: 7 }, (_, i) => ({ code: `C${i}`, name: `Môn C${i}`, credits: 3, grade10: 6.0, gradeLetter: 'C', semester: 'HK3' })),
    ...Array.from({ length: 4 }, (_, i) => ({ code: `D${i}`, name: `Môn D${i}`, credits: 3, grade10: 4.5, gradeLetter: 'D', semester: 'HK4' })),
    ...Array.from({ length: 2 }, (_, i) => ({ code: `F${i}`, name: `Môn F${i}`, credits: 3, grade10: 2.0, gradeLetter: 'F', semester: 'HK4' })),
    ...Array.from({ length: 4 }, (_, i) => ({ code: `P${i}`, name: `GDTC ${i}`, credits: 3, grade10: 7.0, gradeLetter: 'P', semester: 'HK1' })),
    { code: 'X1', name: 'Khóa luận', credits: 10, grade10: 0, gradeLetter: 'X', semester: 'HK8' },
  ];

  const transcript = calc.analyzeCurrentTranscript(grades);
  assert.strictEqual(transcript.accumulatedCredits, 108);
  assert.strictEqual(transcript.gradedCredits, 102);
  assert.strictEqual(transcript.inProgressCredits, 10);
  assert.strictEqual(transcript.failedCredits, 6);

  const sim = calc.simulateGoalPlan({
    transcript,
    targetGpa: 3.2,
    remainingNewCredits: 22,
  });

  // (273 + 22*4) / (102 + 22) = 361 / 124 = 2.911 < 3.20
  assert.strictEqual(sim.canReachAllANewOnly, false);
  assert(sim.maxGpaAllANewOnly > 2.9 && sim.maxGpaAllANewOnly < 2.92);
  assert.strictEqual(sim.canReachWithOptimalRetakes, true);
  // Môn ưu tiên đầu tiên phải là F (+12đ/môn) rồi tới D (+9đ/môn)
  assert.strictEqual(sim.optimalRetakes[0].gradeLetter, 'F');
  assert(sim.gpaWithOptimalRetakes >= 3.2);

  // Giả lập người dùng bấm chọn theo gợi ý tối ưu
  const selectedKeys = new Set(sim.optimalRetakes.map((c) => c.key));
  const simWithSelected = calc.simulateGoalPlan({
    transcript,
    targetGpa: 3.2,
    remainingNewCredits: 22,
    selectedRetakeKeys: selectedKeys,
  });
  assert.strictEqual(simWithSelected.simulatedReached, true);
  assert(simWithSelected.simulatedGpa >= 3.2);
});

runTest('2. Sinh viên GPA 3.00 (60 TC), còn 30 TC mới: A full đạt Giỏi (3.20) và tính đúng tổ hợp A/B', () => {
  const grades = Array.from({ length: 20 }, (_, i) => ({
    code: `M${i}`,
    name: `Môn B${i}`,
    credits: 3,
    grade10: 7.5,
    gradeLetter: 'B',
    semester: 'HK1',
  }));

  const transcript = calc.analyzeCurrentTranscript(grades);
  assert.strictEqual(transcript.currentGpa4, 3.0);
  const sim = calc.simulateGoalPlan({
    transcript,
    targetGpa: 3.2,
    remainingNewCredits: 30,
  });

  assert.strictEqual(sim.canReachAllANewOnly, true);
  // (180 + 120) / 90 = 3.333...
  assert(sim.maxGpaAllANewOnly > 3.33 && sim.maxGpaAllANewOnly < 3.34);
  // Tổng 90 TC * 3.20 = 288đ -> phần mới 30 TC cần 108đ => cần ít nhất 18 TC A + 12 TC B
  assert.strictEqual(sim.creditsANeeded, 18);
  assert.strictEqual(sim.creditsBNeeded, 12);
});

runTest('3. Trường hợp bảng điểm trống hoặc 0 tín chỉ còn lại không gây NaN', () => {
  const transcript = calc.analyzeCurrentTranscript([]);
  const simZero = calc.simulateGoalPlan({
    transcript,
    targetGpa: 3.2,
    remainingNewCredits: 0,
  });
  assert.strictEqual(Number.isNaN(simZero.simulatedGpa), false);
  assert.strictEqual(simZero.simulatedGpa, 0);

  const simFresh = calc.simulateGoalPlan({
    transcript,
    targetGpa: 3.2,
    remainingNewCredits: 15,
  });
  assert.strictEqual(simFresh.maxGpaAllANewOnly, 4.0);
  assert.strictEqual(simFresh.canReachAllANewOnly, true);
});

runTest('4. Giao diện grades/index.tsx & GpaGoalModal.tsx tích hợp đúng và giữ nút Chi tiết trên header', () => {
  const gradesIndexPath = path.join(__dirname, '../../frontend/app/(main)/grades/index.tsx');
  const gradesContent = fs.readFileSync(gradesIndexPath, 'utf8');
  assert(gradesContent.includes('router.push("/(main)/grades/grades_detail")'), 'Nút Chi tiết trên NavHeader phải được giữ lại');
  assert(gradesContent.includes('setGoalModalVisible(true)'), 'Thẻ tổng kết GPA phải mở modal mục tiêu');
  assert(!gradesContent.includes('Xem bảng điểm chi tiết thành phần'), 'Nút cũ trong thẻ tổng kết phải được thay thế');
  assert(gradesContent.includes('<GpaGoalModal'), 'Phải render GpaGoalModal');

  const modalPath = path.join(__dirname, '../../frontend/src/features/grades/components/GpaGoalModal.tsx');
  const modalContent = fs.readFileSync(modalPath, 'utf8');
  assert(modalContent.includes('A full'), 'Modal phải có nội dung giả lập A full');
  assert(modalContent.includes('GPA_GOAL_PRESETS'), 'Modal phải sử dụng preset Khá / Giỏi / Xuất sắc');
});

console.log(`\nKết quả: ${passedCount}/${totalCount} kiểm tra thành công.`);
if (passedCount !== totalCount) process.exit(1);
