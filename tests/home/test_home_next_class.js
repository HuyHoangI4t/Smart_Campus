const assert = require("assert");
const fs = require("fs");
const path = require("path");
const ts = require("../../frontend/node_modules/typescript");

const sourcePath = path.resolve(
  __dirname,
  "../../frontend/src/features/home/utils/nextClassUtils.ts"
);
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;
const moduleExports = {};
new Function("exports", compiled)(moduleExports);

const { computeNextClass } = moduleExports;
const thursday = [{ course: "Cơ sở dữ liệu", day: "Thứ 5", date: "03/12/2026", time: "Tiết 1-4" }];

const inProgress = computeNextClass(thursday, new Date(2026, 11, 3, 7, 10));
assert.strictEqual(inProgress.status, "IN_PROGRESS");
assert.strictEqual(inProgress.statusLabel, "ĐANG HỌC");

const upcomingToday = computeNextClass(thursday, new Date(2026, 11, 3, 6, 30));
assert.strictEqual(upcomingToday.status, "UPCOMING");
assert.strictEqual(upcomingToday.statusLabel, "SẮP TỚI");
assert.strictEqual(upcomingToday.dayText, "Hôm nay");

const nextWeek = computeNextClass([
  { course: "Lịch thứ Sáu đã qua", day: "Thứ 6", date: "04/12/2026", time: "Tiết 1-4" },
  { course: "Lịch cuối tuần", day: "Thứ 7", date: "05/12/2026", time: "Tiết 1-4" },
  {
    course: "Lập trình di động",
    day: "Thứ Hai",
    weekRange: "Từ ngày 07/12/2026 đến ngày 13/12/2026",
    time: "Tiết 1-4",
  },
], new Date(2026, 11, 4, 18, 0));
assert.strictEqual(nextWeek.subject, "Lập trình di động");
assert.strictEqual(nextWeek.status, "UPCOMING");
assert.strictEqual(nextWeek.dayText, "Thứ Hai, 07/12");

const weekendOnly = computeNextClass([
  { course: "Lịch Thứ Bảy", day: "Thứ 7", date: "05/12/2026", time: "Tiết 1-4" },
  { course: "Lịch Chủ Nhật", day: "Chủ Nhật", date: "06/12/2026", time: "Tiết 1-4" },
], new Date(2026, 11, 4, 18, 0));
assert.strictEqual(weekendOnly, null);

console.log("✅ Home schedule: chỉ hiển thị đang học/sắp tới/không có lịch; bỏ qua cuối tuần và chọn tuần sau.");
