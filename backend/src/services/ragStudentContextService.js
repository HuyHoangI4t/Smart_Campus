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
      semesterBreakdown: [],
      improvementCandidates: [],
      gpaGoalAnalysis: null,
      scholarshipAnalysis: null,
      tuition: "Chưa có dữ liệu học phí",
      unpaidCourses: [],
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
        summary.unpaidCourses = unpaidRows.slice(0, 8).map((g) => ({
          course: g.ten_hp,
          semester: g.hoc_ky || "",
          status: g.hoc_phi || "Chưa nộp",
        }));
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

        // Nhóm bảng điểm chi tiết theo từng học kỳ (mới nhất lên đầu)
        const semMap = new Map();
        const letterTo4 = { A: 4, B: 3, C: 2, D: 1, F: 0 };
        processed.data.forEach((g) => {
          const semKey = (g.hoc_ky || "Khác").trim();
          if (!semMap.has(semKey)) {
            semMap.set(semKey, { semester: semKey, totalCredits: 0, gradedCredits: 0, sum4: 0, courses: [] });
          }
          const bucket = semMap.get(semKey);
          const cred = Number(g.so_tin_chi) || 0;
          const letter = (g.diem_chu || "X").toUpperCase();
          if (letterTo4[letter] !== undefined && cred > 0) {
            bucket.gradedCredits += cred;
            bucket.sum4 += letterTo4[letter] * cred;
          }
          bucket.totalCredits += cred;
          bucket.courses.push({
            course: g.ten_hp,
            credits: cred,
            score10: g.diem_hp,
            letter,
          });
        });
        summary.semesterBreakdown = Array.from(semMap.values())
          .map((s) => ({
            semester: s.semester,
            totalCredits: s.totalCredits,
            semesterGpa4: s.gradedCredits > 0 ? Number((s.sum4 / s.gradedCredits).toFixed(2)) : null,
            courses: s.courses,
          }))
          .reverse()
          .slice(0, 6);

        // Danh sách môn điểm thấp ưu tiên học cải thiện (F -> D -> C, ưu tiên số tín chỉ cao)
        const priorityRank = { F: 0, D: 1, C: 2 };
        summary.improvementCandidates = processed.data
          .filter((g) => priorityRank[(g.diem_chu || "").toUpperCase()] !== undefined)
          .sort((a, b) => {
            const pDiff = priorityRank[(a.diem_chu || "").toUpperCase()] - priorityRank[(b.diem_chu || "").toUpperCase()];
            if (pDiff !== 0) return pDiff;
            return (Number(b.so_tin_chi) || 0) - (Number(a.so_tin_chi) || 0);
          })
          .slice(0, 6)
          .map((g) => ({
            course: g.ten_hp,
            credits: Number(g.so_tin_chi) || 0,
            letter: (g.diem_chu || "").toUpperCase(),
            score10: g.diem_hp,
          }));

        // Giả lập mục tiêu GPA (Full A các tín chỉ đang học & toàn bộ tín chỉ còn lại của khóa 130 TC)
        const gradedCredits = Number(processed.summary?.gradedCredits) || 0;
        const accumulatedCredits = Number(processed.summary?.accumulatedCredits) || 0;
        const inProgressCredits = Number(processed.summary?.inProgressCredits) || 0;
        const currentGpa4 = Number(processed.summary?.gpa4) || 0;
        if (gradedCredits > 0) {
          const currentQualityPoints = currentGpa4 * gradedCredits;
          const programTotalCredits = Math.max(130, accumulatedCredits + inProgressCredits);
          const remainingProgramCredits = Math.max(inProgressCredits, programTotalCredits - accumulatedCredits);
          const fullAInProgressGpa4 =
            inProgressCredits > 0
              ? Number(((currentQualityPoints + inProgressCredits * 4.0) / (gradedCredits + inProgressCredits)).toFixed(2))
              : currentGpa4;
          const fullARemainingProgramGpa4 =
            remainingProgramCredits > 0
              ? Number(((currentQualityPoints + remainingProgramCredits * 4.0) / (gradedCredits + remainingProgramCredits)).toFixed(2))
              : currentGpa4;

          // Tính sơ bộ số tín chỉ cần học cải thiện lên A để đạt Giỏi (3.20) sau khi đã full A các tín chỉ mới
          let extraQualityNeededForGood = 0;
          const totalAfterRemaining = gradedCredits + remainingProgramCredits;
          if (fullARemainingProgramGpa4 < 3.2) {
            extraQualityNeededForGood = Math.max(0, 3.2 * totalAfterRemaining - (currentQualityPoints + remainingProgramCredits * 4.0));
          }
          // Giả sử cải thiện từ D (1.0 -> 4.0, +3/TC) hoặc C (2.0 -> 4.0, +2/TC)
          const minCreditsImproveFromD = extraQualityNeededForGood > 0 ? Math.ceil(extraQualityNeededForGood / 3) : 0;
          const minCreditsImproveFromC = extraQualityNeededForGood > 0 ? Math.ceil(extraQualityNeededForGood / 2) : 0;

          summary.gpaGoalAnalysis = {
            currentGpa4,
            gradedCredits,
            accumulatedCredits,
            inProgressCredits,
            programTotalCredits,
            remainingProgramCredits,
            fullAInProgressGpa4,
            fullARemainingProgramGpa4,
            canReachGoodWithNewOnly: fullARemainingProgramGpa4 >= 3.2,
            canReachExcellentWithNewOnly: fullARemainingProgramGpa4 >= 3.6,
            minCreditsImproveFromD,
            minCreditsImproveFromC,
          };
        }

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
