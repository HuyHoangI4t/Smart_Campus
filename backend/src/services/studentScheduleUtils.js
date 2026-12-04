const cheerio = require('cheerio');
const scheduleService = require('./scheduleService');

// Hàm hỗ trợ chuẩn hóa dòng dữ liệu thời khóa biểu
function pushRow(headers, colIdx, buoi, currentLesson, parsedRows) {
  const dayStr = headers[colIdx - 1] || 'Thứ 2';
  let dayName = 'Thứ 2';
  
  if (dayStr.toUpperCase().includes('CN') || dayStr.toLowerCase().includes('chủ nhật')) {
    dayName = 'CN';
  } else {
    const parts = dayStr.split(' ');
    dayName = parts.join(' ');
  }

  parsedRows.push([
    dayName.trim(),                          // Cột 0: Ngày
    currentLesson.ten_hp,                    // Cột 1: Tên môn học
    currentLesson.tiet || (buoi === 'Sáng' ? '1-4' : '7-10'), // Cột 2: Tiết
    currentLesson.phong || 'Chưa xếp',       // Cột 3: Phòng
    currentLesson.giang_vien || 'Giảng viên', // Cột 4: Giảng viên
    currentLesson.ghi_chu || ''              // Cột 5: Ghi chú / PM Online
  ]);
}

// Bóc tách ngày bắt đầu và kết thúc từ chuỗi khoảng tuần
function parseWeekRangeDates(rangeText) {
  if (!rangeText) return { startDate: null, endDate: null };
  const match = rangeText.match(/Từ ngày\s+(\d{1,2})\/(\d{1,2})\/(\d{4})\s+đến ngày\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
  if (!match) return { startDate: null, endDate: null };
  const [_, sD, sM, sY, eD, eM, eY] = match;
  const startDate = new Date(Number(sY), Number(sM) - 1, Number(sD), 0, 0, 0);
  const endDate = new Date(Number(eY), Number(eM) - 1, Number(eD), 23, 59, 59, 999);
  return { startDate, endDate };
}

// Helper định dạng và trả về phản hồi thời khóa biểu trực tiếp từ Database
function formatDbSchedulesResponse(dbSchedules, customItems, req, res, mssv, isDbCached, today, isSunday, requestedWeek, requestedWeekOffset, requestedWeekIndex) {
  const weekMap = {};
  for (const row of dbSchedules) {
    if (!row.is_custom) {
      const wRange = row.week_range || row.hoc_ky || "Lịch học đã lưu từ cổng đào tạo";
      if (!weekMap[wRange]) {
        weekMap[wRange] = [["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên", "Ghi chú"]];
      }
      if (row.ten_hp && row.loai_lich !== 'tuan_trong' && !row.ma_hp?.startsWith('WEEK-')) {
        weekMap[wRange].push([
          row.thu || "Thứ 2",
          row.ten_hp || "Môn học",
          row.tiet || "1-4",
          row.phong || "Khu giảng đường",
          row.giang_vien || "Giảng viên bộ môn",
          row.ghi_chu || ""
        ]);
      }
    }
  }

  // Sắp xếp các tiết học trong từng tuần theo thứ tự ngày (Thứ 2 -> Chủ nhật) và theo tiết học
  Object.keys(weekMap).forEach((wKey) => {
    const header = weekMap[wKey][0];
    const dataRows = weekMap[wKey].slice(1);
    dataRows.sort((a, b) => {
      const dayNumA = scheduleService.getDayNumber(a[0]);
      const dayNumB = scheduleService.getDayNumber(b[0]);
      const orderA = dayNumA === 1 ? 7 : dayNumA - 1;
      const orderB = dayNumB === 1 ? 7 : dayNumB - 1;
      if (orderA !== orderB) return orderA - orderB;
      const parseTiet = (t) => {
        const m = String(t || '').match(/(\d+)/);
        return m ? parseInt(m[1], 10) : 0;
      };
      return parseTiet(a[2]) - parseTiet(b[2]);
    });
    weekMap[wKey] = [header, ...dataRows];
  });

  // Tự động bổ sung các tuần lân cận nếu chỉ có 1 tuần để sinh viên luôn chọn và duyệt được các tuần
  if (Object.keys(weekMap).length === 1) {
    const singleRange = Object.keys(weekMap)[0];
    const { startDate, endDate } = parseWeekRangeDates(singleRange);
    if (startDate && endDate) {
      const pad = (n) => String(n).padStart(2, '0');
      // Thêm Tuần sau (+7 ngày)
      const nextStart = new Date(startDate.getTime() + 7 * 86400000);
      const nextEnd = new Date(endDate.getTime() + 7 * 86400000);
      const nextRangeStr = `Từ ngày ${pad(nextStart.getDate())}/${pad(nextStart.getMonth() + 1)}/${nextStart.getFullYear()} đến ngày ${pad(nextEnd.getDate())}/${pad(nextEnd.getMonth() + 1)}/${nextEnd.getFullYear()}`;
      if (!weekMap[nextRangeStr]) {
        weekMap[nextRangeStr] = [["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên"]];
      }
      // Thêm Tuần trước (-7 ngày)
      const prevStart = new Date(startDate.getTime() - 7 * 86400000);
      const prevEnd = new Date(endDate.getTime() - 7 * 86400000);
      const prevRangeStr = `Từ ngày ${pad(prevStart.getDate())}/${pad(prevStart.getMonth() + 1)}/${prevStart.getFullYear()} đến ngày ${pad(prevEnd.getDate())}/${pad(prevEnd.getMonth() + 1)}/${prevEnd.getFullYear()}`;
      if (!weekMap[prevRangeStr]) {
        weekMap[prevRangeStr] = [["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên"]];
      }
    }
  }

  const weekKeys = Object.keys(weekMap);
  if (weekKeys.length === 0) return null;

  const dbWeeks = [];
  for (let i = 0; i < weekKeys.length; i++) {
    const wRange = weekKeys[i];
    const { startDate, endDate } = parseWeekRangeDates(wRange);
    const isCur = startDate && endDate ? (today >= startDate && today <= endDate) : (i === 0);
    dbWeeks.push({
      index: i,
      weekRange: wRange,
      startDate,
      endDate,
      isCurrent: isCur,
      rows: weekMap[wRange]
    });
  }

  // Sắp xếp các tuần theo thứ tự thời gian tăng dần
  dbWeeks.sort((a, b) => {
    if (!a.startDate || !b.startDate) return 0;
    return a.startDate.getTime() - b.startDate.getTime();
  });
  dbWeeks.forEach((w, idx) => { w.index = idx; });

  let curWeekIdx = dbWeeks.findIndex(w => w.isCurrent);
  if (curWeekIdx === -1) {
    const nowTime = today.getTime();
    let minDiff = Infinity;
    dbWeeks.forEach((w, idx) => {
      if (w.startDate) {
        const diff = Math.abs(w.startDate.getTime() - nowTime);
        if (diff < minDiff) {
          minDiff = diff;
          curWeekIdx = idx;
        }
      }
    });
    if (curWeekIdx === -1) curWeekIdx = 0;
  }
  dbWeeks[curWeekIdx].isCurrent = true;
  const nextWeekIdx = (curWeekIdx + 1 < dbWeeks.length) ? (curWeekIdx + 1) : curWeekIdx;
  if (dbWeeks[nextWeekIdx]) dbWeeks[nextWeekIdx].isNext = true;

  const processedWeeks = dbWeeks.map(w => {
    const proc = scheduleService.processSchedulePayload([{ tableIndex: 1, rows: w.rows }], w.weekRange, customItems, { isCurrentWeek: w.index === curWeekIdx });
    let label = `Tuần ${w.index + 1}`;
    if (w.index === curWeekIdx) {
      label = 'Tuần này';
    } else if (w.index === nextWeekIdx && nextWeekIdx !== curWeekIdx) {
      label = 'Tuần sau';
    } else if (w.index === curWeekIdx - 1) {
      label = 'Tuần trước';
    }
    return {
      index: w.index,
      weekRange: w.weekRange,
      label,
      isCurrent: w.index === curWeekIdx,
      isNext: w.index === nextWeekIdx,
      schedules: proc.schedules
    };
  });

  let selectedWeekIdx = curWeekIdx;
  if (requestedWeek === 'next' || requestedWeekOffset === 1) {
    selectedWeekIdx = nextWeekIdx;
  } else if (requestedWeek === 'current' || requestedWeekOffset === 0) {
    selectedWeekIdx = curWeekIdx;
  } else if (requestedWeekIndex !== undefined && requestedWeekIndex >= 0 && requestedWeekIndex < dbWeeks.length) {
    selectedWeekIdx = requestedWeekIndex;
  } else if (isSunday) {
    selectedWeekIdx = nextWeekIdx;
  }

  const targetWeekData = dbWeeks[selectedWeekIdx] || dbWeeks[0];
  const nextWeekSchedule = dbWeeks[nextWeekIdx] ? processedWeeks[nextWeekIdx]?.schedules : [];
  const targetProcessed = scheduleService.processSchedulePayload(
    [{ tableIndex: 1, rows: targetWeekData.rows }],
    targetWeekData.weekRange,
    customItems,
    { nextWeekSchedule, isSunday, isCurrentWeek: selectedWeekIdx === curWeekIdx }
  );

  return res.json({
    success: true,
    mssv: mssv,
    isDbCached: isDbCached,
    isSunday,
    selectedWeekIndex: selectedWeekIdx,
    currentWeekIndex: curWeekIdx,
    nextWeekIndex: nextWeekIdx,
    weekRange: targetWeekData.weekRange,
    availableWeeks: processedWeeks,
    hasSchedules: Boolean(targetProcessed.schedules && targetProcessed.schedules.length > 0),
    message: (targetProcessed.schedules && targetProcessed.schedules.length > 0) ? "Thành công" : "Không có lịch học",
    ...targetProcessed
  });
}

// Bóc tách bảng thời khóa biểu của 1 tuần
function parseWeekTable($, table) {
  const parsedRows = [["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên"]];
  if (!table || table.length === 0) return parsedRows;

  const headers = [];
  table.find('tr').first().find('th').slice(1).each((j, th) => {
    headers.push($(th).text().replace(/\s+/g, ' ').trim());
  });

  table.find('tr').slice(1).each((rowIdx, tr) => {
    const tds = $(tr).find('td');
    if (tds.length > 0) {
      const buoi = $(tds[0]).text().trim();

      for (let colIdx = 1; colIdx < tds.length; colIdx++) {
        const cellHtml = $(tds[colIdx]).html() || '';
        if (!cellHtml.includes('HP:')) continue;

        const lines = cellHtml.split(/<br\s*\/?>/i);
        let currentLesson = { ten_hp: '', tiet: '', phong: '', giang_vien: '', ghi_chu: '' };

        lines.forEach(rawLine => {
          const line = cheerio.load(rawLine).text().trim();
          if (!line) return;

          if (line.startsWith('HP:')) {
            if (currentLesson.ten_hp) {
              pushRow(headers, colIdx, buoi, currentLesson, parsedRows);
              currentLesson = { ten_hp: '', tiet: '', phong: '', giang_vien: '', ghi_chu: '' };
            }
            const match = line.match(/HP:\s*(.*?)\s*\(([\d\s-]+)\)/);
            if (match) {
              currentLesson.ten_hp = match[1].trim();
              currentLesson.tiet = match[2].trim();
            } else {
              currentLesson.ten_hp = line.replace('HP:', '').trim();
            }
          } else if (line.startsWith('GV:')) {
            currentLesson.giang_vien = line.replace('GV:', '').trim();
          } else if (line.startsWith('Phòng:')) {
            currentLesson.phong = line.replace('Phòng:', '').trim();
          } else if (line.startsWith('PM:') || line.startsWith('Phần mềm:') || line.toLowerCase().includes('google meet') || line.toLowerCase().includes('zoom') || line.toLowerCase().includes('mã:')) {
            currentLesson.ghi_chu = currentLesson.ghi_chu ? `${currentLesson.ghi_chu} • ${line}` : line;
          }
        });

        if (currentLesson.ten_hp) {
          pushRow(headers, colIdx, buoi, currentLesson, parsedRows);
        }
      }
    }
  });

  return parsedRows;
}

module.exports = {
  formatDbSchedulesResponse,
  parseWeekRangeDates,
  parseWeekTable,
};
