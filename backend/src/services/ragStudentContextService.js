const db = require("../config/db");
const gradeService = require("./gradeService");
const { stripVietnameseTones } = require("./ragTextUtils");

async function getStudentSummaryFromMySQL(mssv) {
  if (!mssv || mssv === "guest") return null;

  try {
    const summary = {
      mssv,
      ho_ten: "Sinh viên",
      email: "",
      so_dien_thoai: "",
      lop: "",
      khoa: "",
      role: "sinh_vien",
      currentDayText: "",
      tomorrowDayText: "",
      todaySchedule: [],
      tomorrowSchedule: [],
      weeklySchedule: {},
      customSchedules: [],
      onlineCourses: [],
      allCourses: [],
      gpaSummary: null,
      gradeBreakdown: null,
      courseGrades: [],
      inProgressCourses: [],
      failingCourses: [],
      highestCourse: null,
      lowestCourse: null,
      scholarshipAnalysis: null,
      tuition: "Chưa có dữ liệu học phí",
      recentFeedbacks: [],
      recentSosAlerts: [],
    };

    const [
      [users],
      [allSchedules],
      [grades],
      [feedbackRows],
      [sosRows],
    ] = await Promise.all([
      db.query(
        "SELECT mssv, ho_ten, email, so_dien_thoai, lop, khoa, role FROM users WHERE mssv = ? LIMIT 1",
        [mssv]
      ),
      db.query(
        "SELECT ten_hp as course, ma_hp as code, tiet as time, phong as room, giang_vien as lecturer, thu, hoc_ky, is_custom, loai_lich, ghi_chu, ngay_hoc, week_range FROM student_schedules WHERE mssv = ? ORDER BY id ASC",
        [mssv]
      ),
      db.query(
        "SELECT ten_hp, so_tin_chi, diem_dbp, diem_thi1, diem_thi2, diem_1, diem_2, diem_hp, diem_chu, hoc_ky, hoc_phi FROM student_grades WHERE mssv = ?",
        [mssv]
      ),
      db.query(
        "SELECT id, title, category, rating, status, created_at FROM feedback WHERE mssv = ? ORDER BY created_at DESC LIMIT 5",
        [mssv]
      ).catch(() => [[]]),
      db.query(
        "SELECT id, location, incident_type, status, created_at FROM sos_alerts WHERE mssv = ? ORDER BY created_at DESC LIMIT 3",
        [mssv]
      ).catch(() => [[]]),
    ]);

    if (users.length > 0) {
      summary.ho_ten = users[0].ho_ten || summary.ho_ten;
      summary.email = users[0].email || "";
      summary.so_dien_thoai = users[0].so_dien_thoai || "";
      summary.lop = users[0].lop || "";
      summary.khoa = users[0].khoa || "";
      summary.role = users[0].role || "sinh_vien";
    }

    if (Array.isArray(feedbackRows)) {
      summary.recentFeedbacks = feedbackRows.map((f) => ({
        id: f.id,
        title: f.title,
        category: f.category,
        rating: f.rating,
        status: f.status || "Chờ tiếp nhận",
      }));
    }

    if (Array.isArray(sosRows)) {
      summary.recentSosAlerts = sosRows.map((s) => ({
        id: s.id,
        location: s.location,
        incidentType: s.incident_type || "Khẩn cấp",
        status: s.status || "Đã tiếp nhận",
      }));
    }

    // Tính toán thứ hôm nay và thứ ngày mai theo giờ Việt Nam
    const now = new Date();
    const currentDayNum = now.getDay() + 1; // 1 là CN, 2 là Thứ 2, ..., 7 là Thứ 7
    const tomorrowDayNum = (currentDayNum % 7) + 1;

    const getThuName = (num) => (num === 1 ? "Chủ nhật" : `Thứ ${num}`);
    summary.currentDayText = getThuName(currentDayNum);
    summary.tomorrowDayText = getThuName(tomorrowDayNum);

    if (Array.isArray(allSchedules) && allSchedules.length > 0) {
      summary.allCourses = allSchedules;

      const normThu = (str) => stripVietnameseTones(str || "").trim();
      const todayKeywords = [
        normThu(summary.currentDayText),
        currentDayNum === 1 ? "chu nhat" : `thu ${currentDayNum}`,
        `t${currentDayNum}`,
      ];
      const tomorrowKeywords = [
        normThu(summary.tomorrowDayText),
        tomorrowDayNum === 1 ? "chu nhat" : `thu ${tomorrowDayNum}`,
        `t${tomorrowDayNum}`,
      ];

      summary.todaySchedule = allSchedules.filter((s) => {
        const t = normThu(s.thu);
        return todayKeywords.some((k) => t.includes(k));
      });

      summary.tomorrowSchedule = allSchedules.filter((s) => {
        const t = normThu(s.thu);
        return tomorrowKeywords.some((k) => t.includes(k));
      });

      summary.customSchedules = allSchedules.filter(
        (s) => Number(s.is_custom) === 1 || (s.loai_lich && s.loai_lich !== "chinh_khoa")
      );

      summary.onlineCourses = allSchedules.filter((s) => {
        const roomLow = (s.room || "").toLowerCase();
        const noteLow = (s.ghi_chu || "").toLowerCase();
        return roomLow.includes("online") || roomLow.includes("trực tuyến") || noteLow.includes("meet.google");
      });

      // Nhóm theo thứ trong tuần
      const weekly = {};
      allSchedules.forEach((s) => {
        const day = s.thu || "Khác";
        if (!weekly[day]) weekly[day] = [];
        weekly[day].push(`${s.course} (Tiết ${s.time}, Phòng ${s.room || "Chưa xếp"})`);
      });
      summary.weeklySchedule = weekly;
    }

    if (Array.isArray(grades) && grades.length > 0) {
      const processed = gradeService.processGradesPayload(grades);

      // Kiểm tra công nợ học phí thực tế từ cột hoc_phi
      const unpaidRows = grades.filter((g) => {
        const hp = stripVietnameseTones(g.hoc_phi || "");
        return hp.includes("chua") || hp.includes("no") || hp.includes("thieu");
      });
      const paidRows = grades.filter((g) => {
        const hp = stripVietnameseTones(g.hoc_phi || "");
        return hp.includes("da nop") || hp.includes("hoan thanh") || hp.includes("da dong");
      });
      if (unpaidRows.length > 0) {
        summary.tuition = `Còn nợ / chưa hoàn thành học phí (${unpaidRows.length} học phần)`;
      } else if (paidRows.length > 0) {
        summary.tuition = "Đã hoàn thành học phí";
      }

      if (processed && processed.data) {
        const counts = { A: 0, B: 0, C: 0, D: 0, F: 0, P: 0, X: 0 };
        processed.data.forEach((g) => {
          const l = (g.diem_chu || "X").toUpperCase();
          if (counts[l] !== undefined) counts[l]++;
        });
        summary.gradeBreakdown = {
          ...counts,
          gradedCredits: processed.summary?.gradedCredits || 0,
          accumulatedCredits: processed.summary?.accumulatedCredits || 0,
          inProgressCredits: processed.summary?.inProgressCredits || 0,
        };
        summary.courseGrades = processed.data.map((g) => ({
          course: g.ten_hp,
          credits: g.so_tin_chi,
          dbp: g.diem_dbp,
          thi1: g.diem_thi1,
          thi2: g.diem_thi2,
          score10: g.diem_hp,
          letter: g.diem_chu,
          semester: g.hoc_ky,
        }));
        summary.inProgressCourses = processed.data
          .filter((g) => g.diem_chu === "X")
          .map((g) => ({ course: g.ten_hp, credits: g.so_tin_chi, semester: g.hoc_ky }));

        const scoredOnly = processed.data.filter(
          (g) => g.diem_chu !== "X" && g.diem_chu !== "P" && g.diem_hp !== null && !isNaN(Number(g.diem_hp))
        );
        if (scoredOnly.length > 0) {
          scoredOnly.sort((a, b) => Number(b.diem_hp) - Number(a.diem_hp));
          summary.highestCourse = {
            course: scoredOnly[0].ten_hp,
            score10: scoredOnly[0].diem_hp,
            letter: scoredOnly[0].diem_chu,
          };
          const low = scoredOnly[scoredOnly.length - 1];
          summary.lowestCourse = {
            course: low.ten_hp,
            score10: low.diem_hp,
            letter: low.diem_chu,
          };
        }
      }

      if (processed && processed.summary && Number(processed.summary.gradedCredits) > 0) {
        const gpa4 = Number(processed.summary.gpa4) || 0;
        const gpa10 = Number(processed.summary.gpa10) || 0;

        summary.gpaSummary = {
          gpa10,
          gpa4,
          totalCredits: processed.summary.accumulatedCredits || processed.summary.totalCredits,
          gradedCredits: processed.summary.gradedCredits,
          inProgressCredits: processed.summary.inProgressCredits || 0,
          rank: processed.summary.academicRank?.label || "Khá",
          passedCourses: processed.summary.passedCourses,
          failedCourses: processed.summary.failedCourses,
        };

        // Lọc môn điểm F
        summary.failingCourses = (processed.data || [])
          .filter((g) => g.diem_chu === "F")
          .map((g) => ({ course: g.ten_hp, grade: g.diem_chu, score: g.diem_hp, credits: g.so_tin_chi }));

        // Phân tích học bổng khuyến khích
        let scholarshipTier = "Chưa đạt mức học bổng (cần GPA >= 2.50)";
        let advice = "";
        if (gpa4 >= 3.6) {
          scholarshipTier = "Xuất sắc (GPA >= 3.60, ĐRL >= 90)";
          advice = "Duy trì phong độ học tập hiện tại và tích cực tham gia hoạt động rèn luyện!";
        } else if (gpa4 >= 3.2) {
          scholarshipTier = "Giỏi (GPA >= 3.20, ĐRL >= 80)";
          const gap = (3.6 - gpa4).toFixed(2);
          advice = `Bạn chỉ cần tăng thêm ${gap} điểm GPA nữa là chạm mốc Học bổng Xuất sắc!`;
        } else if (gpa4 >= 2.5) {
          scholarshipTier = "Khá (GPA >= 2.50, ĐRL >= 70)";
          const gap = (3.2 - gpa4).toFixed(2);
          advice = `Cố gắng thêm ${gap} điểm GPA để đạt mức Học bổng Giỏi trong kỳ này!`;
        } else {
          const gap = (2.5 - gpa4).toFixed(2);
          advice = `Cần cải thiện ${gap} điểm GPA để đạt mức Học bổng Khá. Nên ưu tiên học lại các môn điểm F/D.`;
        }

        summary.scholarshipAnalysis = {
          currentTier: scholarshipTier,
          advice,
          hasFailedCourse: summary.failingCourses.length > 0,
        };
      }
    }

    return summary;
  } catch (err) {
    console.warn("⚠️ [getStudentSummaryFromMySQL Error]:", err.message);
    return null;
  }
}

module.exports = { getStudentSummaryFromMySQL };
