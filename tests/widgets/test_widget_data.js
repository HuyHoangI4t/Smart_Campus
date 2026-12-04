const assert = require("assert");
const fs = require("fs");
const path = require("path");
const ts = require("../../frontend/node_modules/typescript");

const sourcePath = path.resolve(__dirname, "../../frontend/src/widgets/widgetData.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;
const moduleExports = {};
new Function("exports", compiled)(moduleExports);

const {
  buildScheduleWidgetData,
  getGradesWidgetDisplay,
  isGpsReadyLocation,
  getSosWidgetStatus,
} = moduleExports;

const classes = [
  { course: "Lập trình di động", room: "9.2.04", time: "Tiết 1-4" },
  { course: "Cơ sở dữ liệu", room: "7.3.18", time: "Tiết 7-10" },
];

const activeSchedule = buildScheduleWidgetData(classes, new Date(2026, 4, 18, 9, 0));
assert.strictEqual(activeSchedule.hasClasses, true);
assert.strictEqual(activeSchedule.state, "current");
assert.strictEqual(activeSchedule.subjectName, "Lập trình di động");
assert.strictEqual(activeSchedule.timeText, "07:00–10:40");
assert.strictEqual(activeSchedule.building, "Nhà học số 9");
assert.strictEqual(activeSchedule.remainingCount, 2);
assert.strictEqual(activeSchedule.nextSubjectName, "Cơ sở dữ liệu");

const upcomingSchedule = buildScheduleWidgetData(classes, new Date(2026, 4, 18, 12, 0));
assert.strictEqual(upcomingSchedule.state, "upcoming");
assert.strictEqual(upcomingSchedule.subjectName, "Cơ sở dữ liệu");
assert.strictEqual(upcomingSchedule.remainingCount, 1);

const completedSchedule = buildScheduleWidgetData(classes, new Date(2026, 4, 18, 18, 0));
assert.strictEqual(completedSchedule.hasClasses, false);
assert.strictEqual(completedSchedule.state, "empty");
assert.strictEqual(completedSchedule.remainingCount, 0);

const gradeDisplay = getGradesWidgetDisplay({
  isLoggedIn: true,
  gpa4: "3.25",
  gpa10: "8.20",
  totalCredits: 65,
  programCredits: 130,
  recentCourse: "Cơ sở dữ liệu",
  recentGrade: "A",
});
assert.strictEqual(gradeDisplay.progress, 0.5);
assert.strictEqual(gradeDisplay.recentText, "Mới cập nhật: Cơ sở dữ liệu • A");
assert.strictEqual(getGradesWidgetDisplay(null).gpa4, "--");

assert.match(getSosWidgetStatus({ isLoggedIn: false, gpsReady: true }).primary, /đăng nhập/i);
assert.match(getSosWidgetStatus({ isLoggedIn: true, gpsReady: false }).primary, /GPS chưa đồng bộ/i);
const now = Date.now();
assert.strictEqual(isGpsReadyLocation({ latitude: 1, longitude: 2, capturedAt: now }, now), true);
assert.strictEqual(isGpsReadyLocation({ latitude: 1, longitude: 2 }, now), false);

console.log("✅ Widget data: lịch hiện tại/sắp tới/hết tiết, điểm và SOS fallback đều đạt.");
