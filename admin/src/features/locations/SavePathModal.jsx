import React, { useState, useEffect } from 'react';
import { Footprints, X, GitBranch, MapPin, Activity, Check } from 'lucide-react';
import AdminAPI from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { calculateBranchDistance } from '../../constants/campusData';

export function SavePathModal({
  open,
  editingPath,
  drawingBranches,
  savedPathsCount,
  onClose,
  onSaved,
}) {
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [pathType, setPathType] = useState('walkway');
  const [saving, setSaving] = useState(false);

  const validBranches = (drawingBranches || []).filter((b) => b && b.length >= 2);
  const totalPoints = validBranches.reduce((sum, b) => sum + b.length, 0);
  const totalDist = validBranches.reduce((sum, b) => sum + calculateBranchDistance(b), 0);

  useEffect(() => {
    if (!open) return;
    if (editingPath) {
      setName(editingPath.name || '');
      setPathType(editingPath.path_type || 'walkway');
    } else {
      const count = validBranches.length;
      setName(
        count > 1
          ? `Mạng lưới lối đi ${savedPathsCount + 1} (${count} nhánh)`
          : `Lối đi nội bộ ${savedPathsCount + 1}`
      );
      setPathType('walkway');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingPath]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (validBranches.length === 0) {
      showToast('Cần ít nhất 1 nhánh có từ 2 điểm mốc trở lên!', 'warning');
      return;
    }
    if (!name.trim()) {
      showToast('Vui lòng nhập tên tuyến đường', 'warning');
      return;
    }

    const coordinatesToSave = validBranches.length === 1 ? validBranches[0] : validBranches;
    setSaving(true);

    try {
      let res;
      if (editingPath?.id) {
        res = await AdminAPI.updatePath(editingPath.id, {
          name: name.trim(),
          path_type: pathType,
          coordinates: coordinatesToSave,
        });
      } else {
        res = await AdminAPI.createPath({
          name: name.trim(),
          path_type: pathType,
          coordinates: coordinatesToSave,
        });
      }

      if (!res.success) throw new Error(res.message);

      showToast(
        editingPath
          ? `Đã cập nhật "${name.trim()}" thành công!`
          : `Đã lưu "${name.trim()}" (${validBranches.length} nhánh, ${totalDist}m) thành công!`,
        'success'
      );
      if (typeof onSaved === 'function') await onSaved();
    } catch (err) {
      showToast('Lỗi lưu đường đi: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="savePathModal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="modal-overlay absolute inset-0" onClick={onClose} />
      <div className="modal-content relative bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-100 p-6 z-10 animate-fade-in space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Footprints className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-slate-800">Lưu Tuyến Đường / Lối Đi Mới</h3>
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

        <form id="savePathForm" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Tên tuyến đường / lối đi *
            </label>
            <input
              type="text"
              id="modalPathName"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Lối đi bộ Khu Giảng đường - Ký túc xá..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Loại lối đi
            </label>
            <select
              id="modalPathType"
              value={pathType}
              onChange={(e) => setPathType(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="walkway">Lối đi bộ (Ưu tiên sinh viên)</option>
              <option value="main_road">Trục đường chính nội bộ</option>
              <option value="secondary_road">Đường nhánh / Lối vòng</option>
            </select>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 text-xs text-slate-600 space-y-1">
            <p className="flex items-center gap-1.5">
              <GitBranch className="w-4 h-4 text-amber-500" />
              Số nhánh rẽ: <span className="font-bold text-amber-600">{validBranches.length}</span>{' '}
              nhánh
            </p>
            <p className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-500" />
              Tổng mốc tọa độ:{' '}
              <span className="font-bold text-emerald-600">{totalPoints}</span> điểm
            </p>
            <p className="flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-emerald-500" />
              Tổng chiều dài mạng lưới:{' '}
              <span className="font-bold text-emerald-600">{totalDist}m</span>
            </p>
            <p className="text-[11px] text-slate-400 pt-1">
              Mạng lưới nhiều nhánh này sẽ lập tức đồng bộ cho ứng dụng Sinh viên để dẫn đường đi bộ
              qua các ngã rẽ trong khuôn viên.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            >
              Tiếp tục vẽ
            </button>
            <button
              type="submit"
              id="btnSubmitSavePath"
              disabled={saving}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? (
                <span>Đang lưu...</span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Lưu tuyến đường</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
