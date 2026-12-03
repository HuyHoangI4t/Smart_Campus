import React, { useState, useEffect, useRef, useCallback } from 'react';
import Chart from 'chart.js/auto';
import {
  RefreshCw,
  Send,
  Plus,
  Users,
  GraduationCap,
  MapPin,
  Bell,
  MessageSquare,
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  TrendingUp,
  TrendingDown,
  Activity,
  Inbox,
  CheckCircle2,
} from 'lucide-react';
import AdminAPI from '../../services/api';
import { subscribeSocketEvent } from '../../services/socketService';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { StarRatingBadge } from '../../components/StarRatingBadge';

export function DashboardPage({
  isActive,
  socketConnected,
  refreshSignal,
  onSwitchTab,
  onStatsLoaded,
  onViewFeedbackItem,
  onFocusSosAlert,
}) {
  const { showToast } = useToast();

  const [weekOffset, setWeekOffset] = useState(0);
  const [stats, setStats] = useState(null);
  const [activityChart, setActivityChart] = useState(null);
  const [recentFeedback, setRecentFeedback] = useState([]);
  const [recentSos, setRecentSos] = useState([]);

  const distCanvasRef = useRef(null);
  const activityCanvasRef = useRef(null);
  const trendCanvasRef = useRef(null);

  const distChartRef = useRef(null);
  const activityChartRef = useRef(null);
  const trendChartRef = useRef(null);
  const activityChartDataRef = useRef(null);
  const isFetchingRef = useRef(false);
  const onStatsLoadedRef = useRef(onStatsLoaded);
  onStatsLoadedRef.current = onStatsLoaded;

  const loadStats = useCallback(
    async (silent = false, targetOffset = weekOffset) => {
      if (!AdminAPI.getToken()) return;
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;

      try {
        const res = await AdminAPI.getStats(targetOffset);
        if (!res || !res.success) {
          throw new Error(res?.message || 'Không thể tải thống kê');
        }

        const nextStats = res.stats || {};
        setStats(nextStats);
        setActivityChart(res.activityChart || null);
        activityChartDataRef.current = res.activityChart || null;
        setRecentFeedback(res.recentFeedback || []);
        setRecentSos(res.recentSos || []);

        if (typeof onStatsLoadedRef.current === 'function') {
          onStatsLoadedRef.current(nextStats);
        }

        if (!silent) {
          showToast('Đã làm mới dữ liệu thời gian thực', 'success');
        }
      } catch (err) {
        if (!silent) {
          showToast('Không thể tải dữ liệu thống kê: ' + err.message, 'error');
        }
      } finally {
        isFetchingRef.current = false;
      }
    },
    [weekOffset, showToast]
  );

  // Nạp lại khi tab được mở hoặc weekOffset thay đổi hoặc nhận refreshSignal
  useEffect(() => {
    if (isActive) {
      loadStats(true, weekOffset);
    }
  }, [isActive, weekOffset, refreshSignal, loadStats]);

  // Lắng nghe các sự kiện Socket.IO cập nhật thống kê thời gian thực
  useEffect(() => {
    const events = [
      'stats_update',
      'activity_update',
      'new_sos',
      'sos_status_changed',
      'sos_deleted',
      'new_feedback',
      'feedback_status_changed',
      'feedback_deleted',
      'notifications_changed',
    ];
    const unsubs = events.map((ev) =>
      subscribeSocketEvent(ev, () => {
        if (AdminAPI.getToken()) {
          loadStats(true, weekOffset);
        }
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [loadStats, weekOffset]);

  // Render hoặc cập nhật mượt mà 3 biểu đồ Chart.js
  useEffect(() => {
    if (!stats) return;

    const students = Number(stats.totalStudents || 0);
    const admins = Math.max(0, Number(stats.totalUsers || 0) - students);
    const feedback = Number(stats.totalFeedback || 0);
    const sos = Number(stats.totalSosAlerts || 0);
    const totalItems = students + admins + feedback + sos;

    // 1. Doughnut Chart
    if (distCanvasRef.current) {
      if (distChartRef.current) {
        distChartRef.current.data.datasets[0].data = [students, admins, feedback, sos];
        distChartRef.current.update('none');
      } else {
        distChartRef.current = new Chart(distCanvasRef.current, {
          type: 'doughnut',
          data: {
            labels: ['Sinh viên', 'Quản trị viên', 'Phản ánh', 'Cảnh báo SOS'],
            datasets: [
              {
                data: [students, admins, feedback, sos],
                backgroundColor: ['#2563EB', '#F59E0B', '#10B981', '#EF4444'],
                borderWidth: 3,
                borderRadius: 6,
                borderColor: '#FFFFFF',
                hoverOffset: 8,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'nearest', intersect: false },
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  boxWidth: 10,
                  boxHeight: 10,
                  usePointStyle: true,
                  pointStyle: 'circle',
                  padding: 14,
                  font: { size: 11, family: 'Inter', weight: '600' },
                },
              },
              tooltip: {
                enabled: true,
                backgroundColor: 'rgba(15, 23, 42, 0.92)',
                titleColor: '#FFFFFF',
                bodyColor: '#F8FAFC',
                borderColor: '#334155',
                borderWidth: 1,
                padding: 12,
                cornerRadius: 10,
                boxPadding: 6,
                callbacks: {
                  label: (item) => {
                    const val = Number(item.raw ?? 0);
                    const dataset = item.dataset?.data || [];
                    const total = dataset.reduce((s, v) => s + Number(v || 0), 0) || 1;
                    const pct = Math.round((val / total) * 100);
                    return ` ${item.label}: ${val.toLocaleString('vi-VN')} (${pct}%)`;
                  },
                },
              },
            },
            cutout: '72%',
          },
        });
      }
    }

    // 2. Bar Chart (Tần suất hoạt động & tương tác)
    const labels =
      activityChart?.labels?.length ? activityChart.labels : ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const interactions =
      activityChart?.interactions?.length ? activityChart.interactions : [0, 0, 0, 0, 0, 0, 0];
    const feedbackData =
      activityChart?.feedback?.length ? activityChart.feedback : [0, 0, 0, 0, 0, 0, 0];

    if (activityCanvasRef.current) {
      if (activityChartRef.current) {
        activityChartRef.current.data.labels = labels;
        activityChartRef.current.data.datasets[0].data = interactions;
        activityChartRef.current.data.datasets[1].data = feedbackData;
        activityChartRef.current.update('none');
      } else {
        activityChartRef.current = new Chart(activityCanvasRef.current, {
          type: 'bar',
          data: {
            labels,
            datasets: [
              {
                label: 'Lượt truy cập',
                data: interactions,
                backgroundColor: '#2563EB',
                hoverBackgroundColor: '#1D4ED8',
                borderRadius: 6,
                maxBarThickness: 24,
                categoryPercentage: 0.7,
                barPercentage: 0.85,
              },
              {
                label: 'Phản ánh sinh viên',
                data: feedbackData,
                backgroundColor: '#38BDF8',
                hoverBackgroundColor: '#0284C7',
                borderRadius: 6,
                maxBarThickness: 24,
                categoryPercentage: 0.7,
                barPercentage: 0.85,
              },
            ],
          },
          plugins: [
            {
              id: 'barValuePlugin',
              afterDatasetsDraw(chart) {
                const { ctx } = chart;
                chart.data.datasets.forEach((dataset, i) => {
                  const meta = chart.getDatasetMeta(i);
                  if (meta.hidden) return;
                  meta.data.forEach((bar, index) => {
                    const val = dataset.data[index];
                    if (val === undefined || val === null || val === 0) return;
                    ctx.save();
                    ctx.fillStyle = '#64748B';
                    ctx.font = 'bold 10px Inter, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'bottom';
                    ctx.fillText(Number(val).toLocaleString('vi-VN'), bar.x, bar.y - 3);
                    ctx.restore();
                  });
                });
              },
            },
          ],
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            hover: { mode: 'index', intersect: false },
            plugins: {
              legend: {
                position: 'top',
                align: 'end',
                labels: {
                  boxWidth: 10,
                  boxHeight: 10,
                  usePointStyle: true,
                  pointStyle: 'circle',
                  font: { size: 11, family: 'Inter', weight: '600' },
                },
              },
              tooltip: {
                enabled: true,
                mode: 'index',
                intersect: false,
                backgroundColor: 'rgba(15, 23, 42, 0.92)',
                titleColor: '#FFFFFF',
                bodyColor: '#F8FAFC',
                borderColor: '#334155',
                borderWidth: 1,
                padding: 12,
                cornerRadius: 10,
                boxPadding: 6,
                usePointStyle: true,
                callbacks: {
                  title: (items) => {
                    const idx = items[0]?.dataIndex;
                    const current = activityChartDataRef.current;
                    if (current?.dates?.[idx]) {
                      return `${items[0].label} (${current.dates[idx]})`;
                    }
                    return items[0]?.label || '';
                  },
                  label: (context) => {
                    const val = Number(context.raw ?? 0);
                    const unit = context.dataset.label?.includes('Phản ánh') ? 'ý kiến' : 'lượt';
                    return ` ${context.dataset.label}: ${val.toLocaleString('vi-VN')} ${unit}`;
                  },
                },
              },
            },
            scales: {
              y: {
                beginAtZero: true,
                grid: { color: '#F1F5F9' },
                border: { dash: [4, 4] },
                ticks: { font: { size: 10 }, color: '#94A3B8' },
              },
              x: {
                grid: { display: false },
                ticks: { font: { size: 11, weight: '600' }, color: '#64748B' },
              },
            },
          },
        });
      }
    }

    // 3. Spline Line Chart (Xu hướng SOS & Giải quyết)
    const sosData = activityChart?.sos?.length ? activityChart.sos : [0, 0, 0, 0, 0, 0, 0];
    const resolvedData =
      activityChart?.resolved?.length ? activityChart.resolved : [0, 0, 0, 0, 0, 0, 0];

    if (trendCanvasRef.current) {
      if (trendChartRef.current) {
        trendChartRef.current.data.labels = labels;
        trendChartRef.current.data.datasets[0].data = sosData;
        trendChartRef.current.data.datasets[1].data = resolvedData;
        trendChartRef.current.update('none');
      } else {
        const ctx2d = trendCanvasRef.current.getContext('2d');
        const gradRed = ctx2d.createLinearGradient(0, 0, 0, 220);
        gradRed.addColorStop(0, 'rgba(239, 68, 68, 0.22)');
        gradRed.addColorStop(1, 'rgba(239, 68, 68, 0.0)');

        const gradGreen = ctx2d.createLinearGradient(0, 0, 0, 220);
        gradGreen.addColorStop(0, 'rgba(16, 185, 129, 0.20)');
        gradGreen.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

        trendChartRef.current = new Chart(trendCanvasRef.current, {
          type: 'line',
          data: {
            labels,
            datasets: [
              {
                label: 'Cảnh báo SOS',
                data: sosData,
                borderColor: '#EF4444',
                backgroundColor: gradRed,
                fill: true,
                tension: 0.45,
                borderWidth: 2.5,
                pointRadius: 4,
                pointHoverRadius: 7,
                pointHitRadius: 25,
                pointBackgroundColor: '#EF4444',
              },
              {
                label: 'Phản ánh đã giải quyết',
                data: resolvedData,
                borderColor: '#10B981',
                backgroundColor: gradGreen,
                fill: true,
                tension: 0.45,
                borderWidth: 2.5,
                pointRadius: 4,
                pointHoverRadius: 7,
                pointHitRadius: 25,
                pointBackgroundColor: '#10B981',
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            hover: { mode: 'index', intersect: false },
            plugins: {
              legend: {
                position: 'top',
                align: 'end',
                labels: {
                  boxWidth: 10,
                  boxHeight: 10,
                  usePointStyle: true,
                  pointStyle: 'circle',
                  font: { size: 11, family: 'Inter', weight: '600' },
                },
              },
              tooltip: {
                enabled: true,
                mode: 'index',
                intersect: false,
                backgroundColor: 'rgba(15, 23, 42, 0.92)',
                titleColor: '#FFFFFF',
                bodyColor: '#F8FAFC',
                borderColor: '#334155',
                borderWidth: 1,
                padding: 12,
                cornerRadius: 10,
                boxPadding: 6,
                usePointStyle: true,
                callbacks: {
                  title: (items) => {
                    const idx = items[0]?.dataIndex;
                    const current = activityChartDataRef.current;
                    if (current?.dates?.[idx]) {
                      return `${items[0].label} (${current.dates[idx]})`;
                    }
                    return items[0]?.label || '';
                  },
                  label: (context) => {
                    const val = Number(context.raw ?? 0);
                    const unit = context.dataset.label?.includes('SOS')
                      ? 'ca khẩn cấp'
                      : 'vụ hoàn tất';
                    return ` ${context.dataset.label}: ${val.toLocaleString('vi-VN')} ${unit}`;
                  },
                },
              },
            },
            scales: {
              y: {
                beginAtZero: true,
                grid: { color: '#F1F5F9' },
                border: { dash: [4, 4] },
                ticks: { stepSize: 1, precision: 0, font: { size: 10 }, color: '#94A3B8' },
              },
              x: {
                grid: { display: false },
                ticks: { font: { size: 11, weight: '600' }, color: '#64748B' },
              },
            },
          },
        });
      }
    }

    void totalItems;
  }, [stats, activityChart]);

  // Cleanup Chart instances khi component unmount
  useEffect(() => {
    return () => {
      distChartRef.current?.destroy();
      activityChartRef.current?.destroy();
      trendChartRef.current?.destroy();
      distChartRef.current = null;
      activityChartRef.current = null;
      trendChartRef.current = null;
    };
  }, []);

  if (!isActive) return null;

  const usersCount = Number(stats?.totalUsers || 0);
  const studentsCount = Number(stats?.totalStudents || 0);
  const adminsCount = Math.max(0, usersCount - studentsCount);
  const notifsCount = Number(stats?.totalNotifications || 0);
  const fbCount = Number(stats?.totalFeedback || 0);
  const resolvedFbCount = Number(stats?.resolvedFeedback || 0);
  const sosCount = Number(stats?.totalSosAlerts || 0);
  const resolvedSosCount = Number(stats?.resolvedSosAlerts || 0);
  const locCount = Number(stats?.totalLocations || 0);

  const totalDistItems = studentsCount + adminsCount + fbCount + sosCount;
  const studentPct = totalDistItems > 0 ? Math.round((studentsCount / totalDistItems) * 100) : 0;
  const adminPct = totalDistItems > 0 ? Math.round((adminsCount / totalDistItems) * 100) : 0;

  const interactions = activityChart?.interactions || [];
  const totalInteractions = interactions.reduce((sum, v) => sum + Number(v || 0), 0);
  const avgInteractions = Math.round(totalInteractions / Math.max(1, interactions.length));
  const prevInteractions = activityChart?.prevInteractions || [];
  const totalPrevInteractions = prevInteractions.reduce((sum, v) => sum + Number(v || 0), 0);
  const diffPct =
    totalPrevInteractions > 0
      ? Math.round(((totalInteractions - totalPrevInteractions) / totalPrevInteractions) * 100)
      : null;

  const totalIncidents = sosCount + fbCount;
  const totalResolved = resolvedSosCount + resolvedFbCount;
  const resolveRate = totalIncidents > 0 ? Math.round((totalResolved / totalIncidents) * 100) : 0;

  const rangeText = activityChart?.weekRangeFormatted || '';
  const weekLabel = activityChart?.weekLabel || 'Tuần này';

  const weekOptions = [];
  for (let i = 0; i >= -12; i--) {
    weekOptions.push({
      value: i,
      label:
        i === 0
          ? 'Tuần này (Hiện tại)'
          : i === -12
          ? '12 tuần trước (3 tháng)'
          : `${Math.abs(i)} tuần trước`,
    });
  }
  if (weekOffset < -12) {
    weekOptions.push({ value: weekOffset, label: `${Math.abs(weekOffset)} tuần trước` });
  }

  return (
    <section id="tab-dashboard" className="space-y-6 animate-fade-in">
      {/* Welcome Greeting Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              Bảng Điều Khiển Trung Tâm
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              Hệ Thống Thông Minh
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Giám sát toàn diện người dùng, khuôn viên trường học, phản ánh sinh viên và cứu hộ SOS
            theo thời gian thực.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            id="dashboardRealtimeBadge"
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold shadow-sm ${
              socketConnected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full animate-ping ${
                socketConnected ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span id="dashboardRealtimeText">
              {socketConnected ? 'Socket.IO: Trực tiếp' : 'Socket.IO: Mất kết nối...'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => loadStats(false, weekOffset)}
            title="Cập nhật dữ liệu ngay lập tức"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchTab('notifications')}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-amber-500" />
            <span>Phát thông báo nhanh</span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchTab('locations')}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm địa điểm</span>
          </button>
        </div>
      </div>

      {/* ROW 1: 6 KPI CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="kpi-card">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
              {stats ? `${usersCount} tài khoản` : 'Hệ thống'}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400">Tổng tài khoản</p>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
            {stats ? usersCount.toLocaleString() : '--'}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 truncate">Tất cả tài khoản hệ thống</p>
        </div>

        <div className="kpi-card">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
              {stats ? `${studentsCount} SV` : 'Chính quy'}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400">Sinh viên</p>
          <h3 className="text-xl sm:text-2xl font-black text-indigo-600 mt-0.5">
            {stats ? studentsCount.toLocaleString() : '--'}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 truncate">Sinh viên chính quy</p>
        </div>

        <div
          className="kpi-card cursor-pointer hover:border-emerald-300"
          onClick={() => onSwitchTab('locations')}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
              {stats ? `${locCount} điểm` : '-- điểm'}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400">Địa điểm ĐH</p>
          <h3 className="text-xl sm:text-2xl font-black text-emerald-600 mt-0.5">
            {stats ? locCount.toLocaleString() : '--'}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 truncate">Giảng đường, ký túc xá</p>
        </div>

        <div className="kpi-card">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
              {stats ? `${notifsCount} tin` : 'Bản tin'}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400">Thông báo</p>
          <h3 className="text-xl sm:text-2xl font-black text-amber-600 mt-0.5">
            {stats ? notifsCount.toLocaleString() : '--'}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 truncate">Đã gửi tới sinh viên</p>
        </div>

        <div className="kpi-card">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-100">
              {stats ? `${fbCount} ý kiến` : 'Góp ý SV'}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400">Phản ánh</p>
          <h3 className="text-xl sm:text-2xl font-black text-cyan-600 mt-0.5">
            {stats ? fbCount.toLocaleString() : '--'}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 truncate">Khiếu nại &amp; góp ý</p>
        </div>

        <div className="kpi-card">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-100">
              {stats ? (sosCount > 0 ? `${sosCount} sự cố` : 'An toàn') : '24/7 Trực'}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400">Cảnh báo SOS</p>
          <h3 className="text-xl sm:text-2xl font-black text-red-600 mt-0.5">
            {stats ? sosCount.toLocaleString() : '--'}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 truncate">Sự cố khẩn cấp</p>
        </div>
      </div>

      {/* ANALYTICS HEADER & WEEK SELECTOR TOOLBAR */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 bg-white p-3.5 sm:px-5 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-800">Thời Gian Phân Tích &amp; Báo Cáo</h4>
            <p className="text-[11px] text-slate-400">
              Chọn tuần để tra cứu và so sánh dữ liệu hoạt động
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            id="btnPrevChartWeek"
            type="button"
            onClick={() => setWeekOffset((prev) => prev - 1)}
            title="Xem tuần trước đó"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative">
            <select
              id="selectChartWeek"
              value={weekOffset}
              onChange={(e) => setWeekOffset(parseInt(e.target.value, 10) || 0)}
              className="appearance-none bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer transition-colors"
            >
              {weekOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            id="btnNextChartWeek"
            type="button"
            disabled={weekOffset >= 0}
            onClick={() => setWeekOffset((prev) => (prev < 0 ? prev + 1 : prev))}
            title="Xem tuần tiếp theo"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <span
            id="selectedWeekRangeBadge"
            className="hidden sm:inline-flex items-center text-[11px] font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100"
          >
            {rangeText || 'Tuần này'}
          </span>

          <button
            id="btnResetCurrentWeek"
            type="button"
            onClick={() => setWeekOffset(0)}
            className="text-[11px] font-bold text-blue-600 hover:text-blue-700 px-2 py-1 rounded-md hover:bg-blue-50 transition-colors cursor-pointer"
          >
            Về tuần này
          </button>
        </div>
      </div>

      {/* ROW 2: 3 ANALYTICS CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Doughnut */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-sm text-slate-900">Cơ Cấu Người Dùng &amp; Dữ Liệu</h4>
              <span className="text-[11px] font-semibold text-slate-400">Hôm nay</span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Tỷ trọng thành phần phân bổ trong hệ thống
            </p>
          </div>
          <div className="h-60 relative flex items-center justify-center">
            <canvas ref={distCanvasRef} id="chartDistribution" />
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center justify-around text-center text-xs">
            <div>
              <span className="text-[10px] text-slate-400 block font-medium">Sinh viên</span>
              <span className="font-bold text-blue-600">{stats ? `${studentPct}%` : '--%'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-medium">Quản trị</span>
              <span className="font-bold text-amber-500">{stats ? `${adminPct}%` : '--%'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-medium">Phản hồi</span>
              <span className="font-bold text-emerald-500">
                {stats ? `${fbCount} ý kiến` : '--'}
              </span>
            </div>
          </div>
        </div>

        {/* Chart 2: Bar Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-sm text-slate-900">
                Tần Suất Hoạt Động &amp; Tương Tác
              </h4>
              <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-lg">
                {weekOffset === 0 ? '7 ngày qua' : `${weekLabel} (${rangeText})`}
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Thống kê lưu lượng truy cập và phản ánh sinh viên
            </p>
          </div>
          <div className="h-60 relative">
            <canvas ref={activityCanvasRef} id="chartActivity" />
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Trung bình: <strong>~{avgInteractions.toLocaleString()} lượt/ngày</strong>
            </span>
            {diffPct !== null ? (
              diffPct >= 0 ? (
                <span className="text-emerald-600 font-semibold flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" /> Tăng {diffPct}% so với tuần trước
                </span>
              ) : (
                <span className="text-amber-600 font-semibold flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5" /> Giảm {Math.abs(diffPct)}% so với tuần
                  trước
                </span>
              )
            ) : (
              <span className="text-blue-600 font-semibold flex items-center gap-1">
                <Activity className="w-3.5 h-3.5" /> Tổng {totalInteractions.toLocaleString()} lượt
                tuần này
              </span>
            )}
          </div>
        </div>

        {/* Chart 3: Spline Line */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-sm text-slate-900">
                Xu Hướng Cảnh Báo SOS &amp; Giải Quyết
              </h4>
              <span className="text-[11px] font-semibold px-2 py-0.5 bg-red-50 text-red-700 rounded-lg">
                Cảnh báo &amp; Xử lý
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Thống kê cảnh báo khẩn cấp phát sinh và tiến độ xử lý giải quyết
            </p>
          </div>
          <div className="h-60 relative">
            <canvas ref={trendCanvasRef} id="chartTrend" />
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              {totalIncidents > 0 ? (
                <>
                  Đã giải quyết:{' '}
                  <strong className="text-emerald-600">
                    {totalResolved}/{totalIncidents} ({resolveRate}%)
                  </strong>{' '}
                  <span className="text-slate-400 font-normal ml-1">
                    • SOS:{' '}
                    <strong className="text-rose-600">
                      {resolvedSosCount}/{sosCount}
                    </strong>
                  </span>
                </>
              ) : (
                <>
                  Tỷ lệ xử lý: <strong className="text-slate-600">Chưa có sự vụ</strong>
                </>
              )}
            </span>
            <span className="text-slate-400">
              {rangeText ? `Chu kỳ T2 - CN (${rangeText})` : 'Chu kỳ T2 - CN'}
            </span>
          </div>
        </div>
      </div>

      {/* ROW 3: DEPARTMENT HIGHLIGHTS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0">
            PT
          </div>
          <div className="min-w-0 flex-1">
            <h5 className="text-xs font-bold text-slate-900 truncate">Phòng Đào Tạo</h5>
            <p className="text-[11px] text-slate-400 truncate">Thời khóa biểu &amp; Sinh viên</p>
            <span className="inline-block mt-1 px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-semibold rounded-md">
              {stats ? `${studentsCount} Sinh viên` : '-- Sinh viên'}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0">
            CT
          </div>
          <div className="min-w-0 flex-1">
            <h5 className="text-xs font-bold text-slate-900 truncate">Phòng Công Tác Sinh Viên</h5>
            <p className="text-[11px] text-slate-400 truncate">Ý kiến &amp; Chế độ chính sách</p>
            <span className="inline-block mt-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-semibold rounded-md">
              {stats ? `${fbCount} Phản ánh` : '-- Phản ánh'}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-700 font-bold flex items-center justify-center shrink-0">
            QT
          </div>
          <div className="min-w-0 flex-1">
            <h5 className="text-xs font-bold text-slate-900 truncate">Phòng Quản Trị &amp; CSVC</h5>
            <p className="text-[11px] text-slate-400 truncate">Bản đồ, Giảng đường &amp; Tòa nhà</p>
            <span className="inline-block mt-1 px-2 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-semibold rounded-md">
              {stats ? `${locCount} Điểm ghim` : '-- Điểm ghim'}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-red-100 text-red-700 font-bold flex items-center justify-center shrink-0">
            BV
          </div>
          <div className="min-w-0 flex-1">
            <h5 className="text-xs font-bold text-slate-900 truncate">Tổ Trực Ban &amp; Bảo Vệ</h5>
            <p className="text-[11px] text-slate-400 truncate">Trực SOS khẩn cấp 24/7</p>
            <span className="inline-block mt-1 px-2 py-0.5 bg-red-50 text-red-700 text-[10px] font-semibold rounded-md">
              {stats ? (sosCount > 0 ? `${sosCount} Cần hỗ trợ` : 'Trực ban sẵn sàng') : '-- Cảnh báo'}
            </span>
          </div>
        </div>
      </div>

      {/* ROW 4: RECENT FEEDBACK & RECENT SOS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Feedback */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Ý Kiến Phản Ánh Sinh Viên Gần Đây
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Các nội dung góp ý gửi từ ứng dụng di động
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('feedback')}
                className="text-xs text-brand-600 font-bold hover:underline cursor-pointer"
              >
                Xem tất cả
              </button>
            </div>

            <div id="recentFeedbackList" className="divide-y divide-slate-100">
              {recentFeedback.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  Chưa có ý kiến phản hồi nào gần đây
                </div>
              ) : (
                recentFeedback.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 hover:bg-slate-50 transition flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-bold text-xs text-slate-800 truncate">
                          {item.title || 'Góp ý'}
                        </span>
                        <span className="badge badge-student text-[10px] py-0.5 px-2">
                          {item.mssv || 'N/A'}
                        </span>
                        <StarRatingBadge rating={item.rating} compact />
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-1">{item.content || ''}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onViewFeedbackItem ? onViewFeedbackItem(item) : onSwitchTab('feedback')
                      }
                      className="text-xs font-bold text-blue-600 hover:text-blue-800 whitespace-nowrap px-2.5 py-1 rounded-lg hover:bg-blue-50 transition cursor-pointer"
                    >
                      Xem
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={() => onSwitchTab('feedback')}
              className="text-xs font-bold text-slate-600 hover:text-brand-600 cursor-pointer"
            >
              Xem toàn bộ danh sách phản ánh &raquo;
            </button>
          </div>
        </div>

        {/* Recent SOS */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Cảnh Báo SOS &amp; Tình Huống Khẩn Cấp
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Tọa độ và thông tin sinh viên gặp sự cố
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('sos')}
                className="text-xs text-brand-600 font-bold hover:underline cursor-pointer"
              >
                Xem tất cả
              </button>
            </div>

            <div id="recentSosList" className="divide-y divide-slate-100">
              {recentSos.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-400" />
                  Hiện tại không có cảnh báo khẩn cấp nào
                </div>
              ) : (
                recentSos.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 hover:bg-red-50/50 transition flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-800">
                            MSSV: {item.mssv || 'N/A'}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatDateTime(item.created_at)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 truncate">
                          {item.message || item.location_name || item.location || 'Khẩn cấp!'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onFocusSosAlert ? onFocusSosAlert(item.id) : onSwitchTab('sos')
                      }
                      className="px-3 py-1.5 text-xs font-bold bg-red-600 text-white rounded-xl hover:bg-red-700 shadow-sm transition cursor-pointer"
                    >
                      Xử lý
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={() => onSwitchTab('sos')}
              className="text-xs font-bold text-slate-600 hover:text-brand-600 cursor-pointer"
            >
              Vào Trung Tâm Trực Ban SOS &raquo;
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
