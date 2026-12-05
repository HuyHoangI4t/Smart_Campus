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
  extractTodayClassesFromApiResponse,
  buildGradesWidgetDataFromApi,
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

// Kiểm tra cấu hình 1x1 cho SosWidget, chế độ Sáng/Tối hệ thống và khoảng đệm chống đè cạnh
const appJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../frontend/app.json"), "utf8")
);
const widgetPlugin = appJson.expo.plugins.find(
  (p) => Array.isArray(p) && p[0] === "react-native-android-widget"
);
assert.ok(widgetPlugin, "Phải có plugin react-native-android-widget trong app.json");
const sosWidgetConfig = widgetPlugin[1].widgets.find((w) => w.name === "SosWidget");
assert.strictEqual(sosWidgetConfig.targetCellWidth, 1);
assert.strictEqual(sosWidgetConfig.targetCellHeight, 1);
assert.strictEqual(sosWidgetConfig.minWidth, "40dp");
assert.strictEqual(sosWidgetConfig.minHeight, "40dp");

// Kiểm tra tự động đồng bộ nền mỗi 30 phút (1800000ms) cho cả 3 widget
for (const widgetCfg of widgetPlugin[1].widgets) {
  assert.strictEqual(
    widgetCfg.updatePeriodMillis,
    1800000,
    `${widgetCfg.name} phải đặt updatePeriodMillis = 1800000 (30 phút)`
  );
}

// Kiểm tra hàm bóc tách lịch hôm nay & điểm từ API cho headless background sync
const mockScheduleApi = {
  success: true,
  availableWeeks: [
    {
      isCurrent: true,
      schedules: [
        { day: "Thứ 2 (18/05/2026)", classes: [{ subject: "Lập trình di động", room: "9.2.04", time: "Tiết 1-4" }] },
        { day: "Thứ 3 (19/05/2026)", classes: [{ subject: "Mạng máy tính", room: "7.1.02", time: "Tiết 7-10" }] },
      ],
    },
  ],
};
const mondayClasses = extractTodayClassesFromApiResponse(mockScheduleApi, new Date(2026, 4, 18, 8, 0));
assert.strictEqual(mondayClasses.length, 1);
assert.strictEqual(mondayClasses[0].subject, "Lập trình di động");

const parsedApiGrades = buildGradesWidgetDataFromApi(
  {
    success: true,
    mssv: "23103023",
    ho_ten: "Nguyễn Văn A",
    summary: { gpa4: "3.45", gpa10: "8.40", totalCredits: 82 },
    grades: [
      { ten_hp: "Lập trình di động", diem_chu: "A" },
      { ten_hp: "Đồ án", diem_chu: "X" },
    ],
  },
  { name: "Fallback", mssv: "23103023" }
);
assert.strictEqual(parsedApiGrades.gpa4, "3.45");
assert.strictEqual(parsedApiGrades.totalCredits, 82);
assert.strictEqual(parsedApiGrades.recentCourse, "Lập trình di động");
assert.strictEqual(parsedApiGrades.recentGrade, "A");
assert.strictEqual(buildGradesWidgetDataFromApi({ success: true, isGuest: true }), null);

for (const file of ["GradesWidget.tsx", "ScheduleWidget.tsx", "SosWidget.tsx"]) {
  const widgetSrc = fs.readFileSync(
    path.resolve(__dirname, "../../frontend/src/widgets", file),
    "utf8"
  );
  assert.ok(widgetSrc.includes("WIDGET_OUTER_GUTTER"), `${file} phải có khoảng đệm ngoài chống đè cạnh`);
  assert.ok(widgetSrc.includes("getWidgetPalette"), `${file} phải hỗ trợ bảng màu Sáng/Tối hệ thống`);
}

const taskHandlerSrc = fs.readFileSync(
  path.resolve(__dirname, "../../frontend/src/widgets/widgetTaskHandler.tsx"),
  "utf8"
);
assert.ok(taskHandlerSrc.includes('theme="light"') && taskHandlerSrc.includes('theme="dark"'));
assert.ok(taskHandlerSrc.includes("REFRESH_WIDGET"), "widgetTaskHandler phải hỗ trợ làm mới nhanh REFRESH_WIDGET");
assert.ok(taskHandlerSrc.includes("refreshScheduleInBackground"), "widgetTaskHandler phải tự đồng bộ lịch nền");
assert.ok(taskHandlerSrc.includes("refreshGradesInBackground"), "widgetTaskHandler phải tự đồng bộ điểm nền");

const widgetServiceSrc = fs.readFileSync(
  path.resolve(__dirname, "../../frontend/src/services/widgetService.native.ts"),
  "utf8"
);
assert.ok(widgetServiceSrc.includes('theme: "light"') && widgetServiceSrc.includes('theme: "dark"'));

console.log("✅ Widget data: lịch hiện tại/sắp tới/hết tiết, điểm, SOS 1x1, Light/Dark & khoảng đệm đều đạt.");
