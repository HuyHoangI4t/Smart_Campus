import React, { useEffect } from 'react';
import { Footprints, X, Eye, Edit3, Trash2, RotateCcw } from 'lucide-react';
import {
  BRANCH_COLORS,
  getPathBranches,
  calculateBranchDistance,
  calculatePathDistance,
} from '../../constants/campusData';

const PATH_TYPE_LABELS = {
  walkway: { text: 'Lối đi bộ', color: 'bg-emerald-100 text-emerald-800' },
  main_road: { text: 'Trục đường chính', color: 'bg-blue-100 text-blue-800' },
  secondary_road: { text: 'Đường nhánh', color: 'bg-purple-100 text-purple-800' },
};

export function ManagePathsModal({
  open,
  paths,
  onClose,
  onFocusPath,
  onEditPath,
  onDeletePath,
  onDeleteBranch,
  onResetDefaultPaths,
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div id="managePathsModal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="modal-overlay absolute inset-0" onClick={onClose} />
      <div className="modal-content relative bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-10 animate-fade-in max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Footprints className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-800">Danh Sách Tuyến Đường Nội Bộ</h3>
              <p className="text-[11px] text-slate-500">
                Mạng lưới lối đi phục vụ thuật toán chỉ đường trong khuôn viên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List */}
        <div id="managePathsList" className="p-6 divide-y divide-slate-100 overflow-y-auto custom-scroll flex-1">
          {!paths || paths.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
                <Footprints className="w-6 h-6" />
              </div>
              <p className="font-semibold text-sm">Chưa có tuyến đường nội bộ nào</p>
              <p className="text-xs text-slate-400 mt-1">
                Bấm nút &ldquo;Vẽ đường&rdquo; trên bản đồ để bắt đầu tạo mạng lưới lối đi.
              </p>
            </div>
          ) : (
            paths.map((p, idx) => {
              const branches = getPathBranches(p.coordinates);
              const dist = calculatePathDistance(p.coordinates);
              const totalPoints = branches.reduce((acc, b) => acc + b.length, 0);
              const typeInfo = PATH_TYPE_LABELS[p.path_type] || {
                text: 'Đường đi',
                color: 'bg-slate-100 text-slate-800',
              };

              return (
                <div key={p.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 font-black text-xs flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h5 className="text-xs font-bold text-slate-900">{p.name}</h5>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${typeInfo.color}`}>
                            {typeInfo.text}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {branches.length > 1 && (
                            <>
                              <b>{branches.length}</b> nhánh •{' '}
                            </>
                          )}
                          <b>{totalPoints}</b> mốc • Dài:{' '}
                          <span className="font-bold text-slate-700">{dist}m</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onFocusPath(p.id)}
                        className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        title="Xem vị trí trên bản đồ"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" /> Xem
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditPath(p.id, 0)}
                        className="px-2.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-800 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        title="Chỉnh sửa tọa độ và vẽ tiếp nhánh"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-brand-700" /> Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePath(p.id, p.name)}
                        className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs transition cursor-pointer"
                        title="Xóa toàn bộ tuyến này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {branches.length > 1 && (
                    <div className="mt-2.5 ml-10 space-y-1.5 border-l-2 border-slate-200 pl-3">
                      {branches.map((b, bIdx) => {
                        const bDist = calculateBranchDistance(b);
                        const bColor = BRANCH_COLORS[bIdx % BRANCH_COLORS.length];
                        return (
                          <div
                            key={bIdx}
                            className="flex items-center justify-between bg-slate-50 hover:bg-slate-100/80 px-2.5 py-1.5 rounded-lg border border-slate-200/60 transition"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs"
                                style={{ backgroundColor: bColor }}
                              />
                              <span className="text-xs font-semibold text-slate-800">
                                Nhánh {bIdx + 1}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                ({b.length} mốc • {bDist}m)
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditPath(p.id, bIdx)}
                                className="px-2 py-0.5 text-[11px] font-bold text-brand-700 hover:bg-brand-50 rounded transition flex items-center gap-0.5 cursor-pointer"
                                title="Chọn và sửa nhánh này trên bản đồ"
                              >
                                <Edit3 className="w-3 h-3" /> Sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteBranch(p.id, bIdx)}
                                className="px-2 py-0.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 rounded transition flex items-center gap-0.5 cursor-pointer"
                                title="Xóa nhánh này khỏi tuyến"
                              >
                                <Trash2 className="w-3 h-3" /> Xóa
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex items-center justify-between gap-2 shrink-0">
          <span id="managePathsTotalCount" className="text-xs text-slate-500 font-medium">
            Tổng cộng: {paths.length} tuyến
          </span>
          <div className="flex items-center gap-2">
            {typeof onResetDefaultPaths === 'function' && (
              <button
                type="button"
                onClick={onResetDefaultPaths}
                className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                <span>Khôi phục mặc định</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
