import React, { useState, useEffect } from 'react';
import { X, Upload } from 'lucide-react';
import AdminAPI from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_USER_AVATAR } from '../../utils/formatters';

export function UserModal({ open, editingUser, onClose, onSaved }) {
  const { showToast } = useToast();

  const [mssv, setMssv] = useState('');
  const [role, setRole] = useState('sinh_vien');
  const [hoTen, setHoTen] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [lop, setLop] = useState('');
  const [khoa, setKhoa] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingUser) {
      setMssv(editingUser.mssv || '');
      setRole(editingUser.role || 'sinh_vien');
      setHoTen(editingUser.ho_ten || '');
      setEmail(editingUser.email || '');
      setPhone(editingUser.so_dien_thoai || '');
      setLop(editingUser.lop || '');
      setKhoa(editingUser.khoa || '');
      setAvatar(editingUser.avatar || '');
      setPassword('');
    } else {
      setMssv('');
      setRole('sinh_vien');
      setHoTen('');
      setEmail('');
      setPhone('');
      setLop('');
      setKhoa('');
      setAvatar('');
      setPassword('');
    }
  }, [open, editingUser]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleAvatarFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Vui lòng chọn ảnh kích thước dưới 2MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setAvatar(String(event.target?.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    const payload = {
      mssv: mssv.trim(),
      ho_ten: hoTen.trim(),
      email: email.trim(),
      so_dien_thoai: phone.trim(),
      lop: lop.trim(),
      khoa: khoa.trim(),
      role,
      avatar: avatar.trim() || undefined,
    };

    const newPwd = password.trim();
    if (newPwd) {
      payload.password = newPwd;
    }

    try {
      if (editingUser) {
        await AdminAPI.updateUser(editingUser.id, payload);
        showToast('Cập nhật tài khoản thành công', 'success');
      } else {
        if (!payload.password) {
          throw new Error('Vui lòng nhập mật khẩu cho tài khoản mới');
        }
        await AdminAPI.createUser(payload);
        showToast('Tạo tài khoản mới thành công', 'success');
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
    <div id="userModal" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="modal-overlay absolute inset-0" onClick={onClose} />
      <div className="modal-content relative bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-10 animate-fade-in">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 id="userModalTitle" className="font-bold text-sm text-slate-800">
            {editingUser
              ? `Chỉnh sửa tài khoản: ${editingUser.mssv || editingUser.ho_ten}`
              : 'Thêm mới tài khoản người dùng'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form id="userForm" onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Avatar preview & input */}
          <div className="flex items-center gap-4 p-3 bg-slate-50 rounded-xl border border-slate-100">
            <div className="relative w-14 h-14 rounded-2xl overflow-hidden bg-slate-200 border-2 border-white shadow-xs shrink-0 flex items-center justify-center">
              <img
                id="modalAvatarPreview"
                src={avatar.trim() || DEFAULT_USER_AVATAR}
                alt="Avatar"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_USER_AVATAR;
                }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Ảnh đại diện (URL hoặc tải ảnh)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  id="modalAvatarInput"
                  value={avatar}
                  onChange={(e) => setAvatar(e.target.value)}
                  placeholder="https://... hoặc bấm tải ảnh"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <label className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition shrink-0 flex items-center gap-1 shadow-2xs">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Tải ảnh</span>
                  <input
                    type="file"
                    id="modalAvatarFileInput"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarFileChange}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Mã sinh viên (MSSV) *
              </label>
              <input
                type="text"
                id="modalMssvInput"
                required
                readOnly={Boolean(editingUser)}
                value={mssv}
                onChange={(e) => setMssv(e.target.value)}
                placeholder="23103001"
                className={`w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                  editingUser ? 'bg-slate-100 text-slate-500' : ''
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Vai trò</label>
              <select
                id="modalRoleInput"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
              >
                <option value="sinh_vien">Sinh viên</option>
                <option value="admin">Quản trị viên</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Họ và tên *
            </label>
            <input
              type="text"
              id="modalNameInput"
              required
              value={hoTen}
              onChange={(e) => setHoTen(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Email</label>
              <input
                type="email"
                id="modalEmailInput"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sinhvien@sv.ttn.edu.vn"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Số điện thoại
              </label>
              <input
                type="tel"
                id="modalPhoneInput"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0987654321"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Lớp</label>
              <input
                type="text"
                id="modalClassInput"
                value={lop}
                onChange={(e) => setLop(e.target.value)}
                placeholder="K23"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Khoa</label>
              <input
                type="text"
                id="modalFacultyInput"
                value={khoa}
                onChange={(e) => setKhoa(e.target.value)}
                placeholder="Công nghệ Thông tin"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mật khẩu</label>
            <input
              type="password"
              id="modalPasswordInput"
              required={!editingUser}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium"
            />
            {editingUser && (
              <p id="modalPasswordHelp" className="text-[11px] text-slate-400 mt-1">
                Để trống nếu không muốn đổi mật khẩu
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              id="saveUserBtn"
              disabled={saving}
              className="px-5 py-2 bg-brand-800 hover:bg-brand-900 disabled:opacity-70 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
            >
              {saving ? '⟳ Đang lưu...' : 'Lưu thông tin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
