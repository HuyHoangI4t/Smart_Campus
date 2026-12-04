import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  UserPlus,
  Users as UsersIcon,
  GraduationCap,
  Shield,
  Edit3,
  Trash2,
} from 'lucide-react';
import AdminAPI from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { UserModal } from './UserModal';

function UserAvatarCell({ user }) {
  const [imgFailed, setImgFailed] = useState(false);
  const firstLetter = (user.ho_ten || 'U').charAt(0).toUpperCase();
  const hasAvatar =
    !imgFailed && user.avatar && typeof user.avatar === 'string' && user.avatar.trim().length > 0;

  if (hasAvatar) {
    return (
      <div className="w-9 h-9 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center shadow-xs">
        <img
          src={user.avatar}
          alt={user.ho_ten || ''}
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-xs text-brand-800 shrink-0">
      {firstLetter}
    </div>
  );
}

export function UsersPage({ isActive, initialSearchQuery, refreshSignal, onDataChanged }) {
  const { showToast, showConfirm } = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  useEffect(() => {
    if (initialSearchQuery !== undefined && initialSearchQuery !== '') {
      setSearchQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AdminAPI.getUsers();
      if (!res.success) throw new Error(res.message);
      setUsers(res.users || []);
    } catch (err) {
      showToast('Không thể tải người dùng: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isActive) {
      loadUsers();
    }
  }, [isActive, refreshSignal, loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) {
        return false;
      }
      if (q) {
        const str = `${u.mssv || ''} ${u.ho_ten || ''} ${u.email || ''} ${u.lop || ''} ${u.khoa || ''}`.toLowerCase();
        if (!str.includes(q)) return false;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter]);
  const studentCount = users.filter((user) => user.role === 'sinh_vien' || !user.role).length;
  const adminCount = users.length - studentCount;

  const handleDelete = (u) => {
    showConfirm(
      'Xác nhận xóa tài khoản',
      `Bạn có chắc chắn muốn xóa tài khoản MSSV: ${u.mssv || 'N/A'}? Thao tác này sẽ xóa toàn bộ dữ liệu liên quan và không thể khôi phục.`,
      async () => {
        try {
          await AdminAPI.deleteUser(u.id);
          showToast(`Đã xóa thành công tài khoản MSSV ${u.mssv}`, 'success');
          await loadUsers();
          if (typeof onDataChanged === 'function') onDataChanged();
        } catch (err) {
          showToast('Lỗi khi xóa: ' + err.message, 'error');
        }
      }
    );
  };

  if (!isActive) return null;

  return (
    <section id="tab-users" className="admin-feature-page users-page space-y-4 animate-fade-in">
      <div className="page-metric-grid">
        <div className="page-metric-card">
          <span className="page-metric-label">Tổng tài khoản</span>
          <strong>{users.length.toLocaleString()}</strong>
          <span className="page-metric-caption">Tất cả tài khoản hệ thống</span>
        </div>
        <div className="page-metric-card page-metric-students">
          <span className="page-metric-label">Sinh viên</span>
          <strong>{studentCount.toLocaleString()}</strong>
          <span className="page-metric-caption">Tài khoản người học</span>
        </div>
        <div className="page-metric-card page-metric-admins">
          <span className="page-metric-label">Quản trị viên</span>
          <strong>{adminCount.toLocaleString()}</strong>
          <span className="page-metric-caption">Cán bộ quản lý hệ thống</span>
        </div>
      </div>

      {/* Control Header */}
      <div className="users-toolbar bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2 max-w-lg">
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              id="userSearchInput"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo MSSV, Họ tên, Email, Lớp, Khoa..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <select
            id="userRoleFilter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="py-2 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold bg-white text-slate-700"
          >
            <option value="all">Tất cả vai trò</option>
            <option value="sinh_vien">Sinh viên</option>
            <option value="admin">Quản trị viên</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span id="usersCountLabel" className="text-xs text-slate-500 font-medium">
            {loading
              ? 'Đang tải...'
              : `Hiển thị ${filteredUsers.length} / ${users.length} tài khoản`}
          </span>
          <button
            type="button"
            onClick={() => {
              setEditingUser(null);
              setModalOpen(true);
            }}
            className="px-4 py-2 bg-brand-800 hover:bg-brand-900 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Thêm Tài Khoản</span>
          </button>
        </div>
      </div>

      {/* Table Card */}
      <div className="data-panel bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="data-panel-heading">
          <div>
            <h2>Danh sách tài khoản</h2>
            <p>Thông tin hồ sơ và quyền truy cập</p>
          </div>
          <span className="data-panel-count">{filteredUsers.length} kết quả</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left admin-table">
            <thead>
              <tr>
                <th className="w-12 text-center">STT</th>
                <th>Họ và Tên</th>
                <th>MSSV</th>
                <th>Vai Trò</th>
                <th>Lớp / Khoa</th>
                <th>Số Điện Thoại</th>
                <th className="text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody id="usersTableBody">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Đang tải danh sách người dùng...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <UsersIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-medium">
                      Không tìm thấy tài khoản người dùng phù hợp
                    </p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u, idx) => {
                  const isStudent = u.role === 'sinh_vien' || !u.role;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50 transition border-b border-slate-100">
                      <td className="text-center font-semibold text-slate-400 text-xs">
                        {idx + 1}
                      </td>
                      <td>
                        <div className="flex items-center gap-3">
                          <UserAvatarCell user={u} />
                          <div>
                            <p className="font-bold text-xs sm:text-sm text-slate-900">
                              {u.ho_ten || 'Chưa cập nhật'}
                            </p>
                            <p className="text-xs text-slate-400 font-mono">{u.email || ''}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="font-mono font-bold text-xs px-2.5 py-1 bg-slate-100 rounded-lg text-slate-700 border border-slate-200">
                          {u.mssv || 'N/A'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${isStudent ? 'badge-student' : 'badge-admin'}`}>
                          {isStudent ? (
                            <GraduationCap className="w-3 h-3" />
                          ) : (
                            <Shield className="w-3 h-3" />
                          )}
                          {isStudent ? 'Sinh viên' : 'Quản trị viên'}
                        </span>
                      </td>
                      <td className="text-xs text-slate-600">
                        <p className="font-medium">{u.lop || '-'}</p>
                        <p className="text-[11px] text-slate-400">{u.khoa || '-'}</p>
                      </td>
                      <td className="text-xs text-slate-500 font-mono">
                        {u.so_dien_thoai || '-'}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(u);
                              setModalOpen(true);
                            }}
                            title="Chỉnh sửa"
                            className="p-1.5 text-slate-500 hover:text-brand-500 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(u)}
                            title="Xóa tài khoản"
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <UserModal
        open={modalOpen}
        editingUser={editingUser}
        onClose={() => setModalOpen(false)}
        onSaved={async () => {
          await loadUsers();
          if (typeof onDataChanged === 'function') onDataChanged();
        }}
      />
    </section>
  );
}
