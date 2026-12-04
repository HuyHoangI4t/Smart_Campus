import React from 'react';
import { AlertTriangle, CheckCircle2, Inbox, MessageSquare } from 'lucide-react';
import { formatDateTime } from '../../../utils/formatters';
import { StarRatingBadge } from '../../../components/StarRatingBadge';

export function RecentActivityPanels({
  recentFeedback,
  recentSos,
  onSwitchTab,
  onViewFeedbackItem,
  onFocusSosAlert,
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
  );
}
