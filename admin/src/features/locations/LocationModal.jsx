import React, { useState, useEffect } from 'react';
import { MapPin, X, Crosshair, Map as MapIcon, Info, Check } from 'lucide-react';
import AdminAPI from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { LOCATION_CATEGORIES } from '../../constants/campusData';

export function LocationModal({
  open,
  editingLocation,
  initialFormData,
  onClose,
  onPickCoordsFromMap,
  onSaved,
}) {
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Giảng đường');
  const [color, setColor] = useState('#3B82F6');
  const [building, setBuilding] = useState('');
  const [floor, setFloor] = useState('');
  const [lat, setLat] = useState('12.65090000');
  const [lng, setLng] = useState('108.02410000');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialFormData) {
      setName(initialFormData.name || '');
      setCategory(initialFormData.category || 'Giảng đường');
      setColor(initialFormData.color || '#3B82F6');
      setBuilding(initialFormData.building || '');
      setFloor(initialFormData.floor || '');
      setLat(initialFormData.lat || '12.65090000');
      setLng(initialFormData.lng || '108.02410000');
      setDescription(initialFormData.description || '');
    } else if (editingLocation) {
      setName(editingLocation.name || '');
      setCategory(editingLocation.category || 'Giảng đường');
      setColor(editingLocation.color || '#3B82F6');
      setBuilding(editingLocation.building || '');
      setFloor(editingLocation.floor || '');
      setLat(Number(editingLocation.lat || 12.6509).toFixed(8));
      setLng(Number(editingLocation.lng || 108.0241).toFixed(8));
      setDescription(editingLocation.description || '');
    } else {
      setName('');
      setCategory('Giảng đường');
      setColor('#3B82F6');
      setBuilding('');
      setFloor('');
      setLat('12.65090000');
      setLng('108.02410000');
      setDescription('');
    }
  }, [open, editingLocation, initialFormData]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const modalCategories = LOCATION_CATEGORIES.filter((c) => c !== 'Tất cả');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    const payload = {
      name: name.trim(),
      category,
      building: building.trim(),
      floor: floor.trim(),
      description: description.trim(),
      lat: parseFloat(lat),
      lng: parseFloat(lng),
      color,
      icon: editingLocation?.icon || 'map-pin',
    };

    try {
      if (!payload.name) throw new Error('Vui lòng nhập tên địa điểm');
      if (isNaN(payload.lat) || isNaN(payload.lng)) {
        throw new Error('Tọa độ vĩ độ và kinh độ phải là số hợp lệ');
      }

      if (editingLocation?.id) {
        await AdminAPI.updateLocation(editingLocation.id, payload);
        showToast('Cập nhật địa điểm thành công!', 'success');
      } else {
        await AdminAPI.createLocation(payload);
        showToast('Thêm địa điểm mới thành công!', 'success');
      }

      onClose();
      if (typeof onSaved === 'function') await onSaved();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="locationModal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="modal-overlay absolute inset-0" onClick={onClose} />
      <div className="modal-content relative bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-10 animate-fade-in max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
            <h3 id="locationModalTitle" className="font-bold text-sm text-slate-800">
              {editingLocation
                ? `Chỉnh sửa địa điểm #${editingLocation.id}: ${editingLocation.name}`
                : 'Thêm Địa Điểm Khuôn Viên Mới'}
            </h3>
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

        {/* Modal Body Form */}
        <form
          id="locationForm"
          onSubmit={handleSubmit}
          className="p-6 space-y-4 overflow-y-auto custom-scroll flex-1"
        >
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Tên địa điểm / Công trình *
            </label>
            <input
              type="text"
              id="modalLocName"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Tòa nhà Điều hành (Khu Hiệu bộ), Nhà học số 2..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Phân loại danh mục
              </label>
              <select
                id="modalLocCategory"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {modalCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Màu sắc ghim bản đồ
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  id="modalLocColor"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-10 h-9 p-0.5 rounded-lg border border-slate-200 cursor-pointer bg-white"
                />
                <span className="text-xs text-slate-500 font-medium">Nhấp chọn màu hiển thị</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Khu / Tên tòa nhà
              </label>
              <input
                type="text"
                id="modalLocBuilding"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                placeholder="VD: Tòa Hiệu Bộ, Nhà học số 5..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Tầng / Vị trí phòng
              </label>
              <input
                type="text"
                id="modalLocFloor"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                placeholder="VD: Tầng 1 - 7, Tầng trệt..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
          </div>

          {/* Tọa độ GPS */}
          <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-brand-800 uppercase flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5" />
                Tọa độ vị trí GPS (Bắt buộc)
              </span>
              <button
                type="button"
                onClick={() =>
                  onPickCoordsFromMap({
                    name: name.trim(),
                    category,
                    building: building.trim(),
                    floor: floor.trim(),
                    description: description.trim(),
                    color,
                    lat: String(lat).trim(),
                    lng: String(lng).trim(),
                  })
                }
                className="text-[11px] font-bold text-brand-800 hover:text-brand-900 underline flex items-center gap-1 cursor-pointer"
              >
                <MapIcon className="w-3 h-3" />
                Chọn nhanh trên bản đồ
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Vĩ độ (Lat) *
                </label>
                <input
                  type="number"
                  step="any"
                  id="modalLocLat"
                  required
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  placeholder="12.650900"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Kinh độ (Lng) *
                </label>
                <input
                  type="number"
                  step="any"
                  id="modalLocLng"
                  required
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  placeholder="108.024100"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono bg-white"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 italic">
              <Info className="w-4 h-4 text-blue-600 inline mr-1" /> Bạn có thể nhấp chuột bất kỳ
              đâu trên bản đồ chính hoặc kéo chốt ghim đỏ để cập nhật tọa độ tự động.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Mô tả chi tiết / Các phòng ban
            </label>
            <textarea
              id="modalLocDescription"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nhập các đơn vị, phòng ban hoặc thông tin giới thiệu..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              id="saveLocationBtn"
              disabled={saving}
              className="px-5 py-2 bg-brand-800 hover:bg-brand-900 disabled:opacity-70 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-2 cursor-pointer"
            >
              {saving ? (
                <span>⟳ Đang lưu...</span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Lưu địa điểm</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
