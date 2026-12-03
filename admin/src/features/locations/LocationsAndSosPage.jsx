import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ShieldAlert,
  MapPin,
  RefreshCw,
  ShieldCheck,
  PhoneCall,
  Crosshair,
  ExternalLink,
  CheckCheck,
  Trash2,
  Search,
  Plus,
  MapPinOff,
  Map as MapIcon,
  Edit3,
} from 'lucide-react';
import AdminAPI from '../../services/api';
import { subscribeSocketEvent } from '../../services/socketService';
import { useToast } from '../../context/ToastContext';
import {
  LOCATION_CATEGORIES,
  TNU_CAMPUS_CENTER,
  getPathBranches,
  calculateBranchDistance,
} from '../../constants/campusData';
import { formatDateTime, isSosResolved } from '../../utils/formatters';
import { CampusMapCard } from './CampusMapCard';
import { SosMapCard } from './SosMapCard';
import { LocationModal } from './LocationModal';
import { SavePathModal } from './SavePathModal';
import { ManagePathsModal } from './ManagePathsModal';

export function LocationsAndSosPage({
  isActive,
  requestedViewMode, // 'locations' | 'sos'
  focusAlertRequest, // { id, nonce } | null
  initialSearchQuery,
  refreshSignal,
  zoom,
  onLocationsCountChange,
  onUnresolvedSosCountChange,
  onDataChanged,
}) {
  const { showToast, showConfirm } = useToast();

  const campusMapRef = useRef(null);
  const sosMapRef = useRef(null);

  // Core data states
  const [locations, setLocations] = useState([]);
  const [paths, setPaths] = useState([]);
  const [sosAlerts, setSosAlerts] = useState([]);

  // Filters & Sub-tab
  const [subTab, setSubTab] = useState('locations'); // 'locations' | 'sos'
  const [locSearch, setLocSearch] = useState('');
  const [locCategory, setLocCategory] = useState('Tất cả');
  const [sosFilter, setSosFilter] = useState('all'); // 'all' | 'active' | 'resolved'

  // Location Modal & Picking Coords States
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [stagedFormData, setStagedFormData] = useState(null);
  const [isPickingMode, setIsPickingMode] = useState(false);
  const [pickingTargetId, setPickingTargetId] = useState(null);
  const [pickedCoords, setPickedCoords] = useState(null);

  // Path Drawing States
  const [isDrawingPathMode, setIsDrawingPathMode] = useState(false);
  const [editingPath, setEditingPath] = useState(null);
  const [drawingBranches, setDrawingBranches] = useState([[]]);
  const [currentBranchIndex, setCurrentBranchIndex] = useState(0);
  const [savePathModalOpen, setSavePathModalOpen] = useState(false);
  const [managePathsModalOpen, setManagePathsModalOpen] = useState(false);

  const loadLocations = useCallback(async () => {
    try {
      const res = await AdminAPI.getLocations();
      if (!res.success) throw new Error(res.message);
      const list = res.locations || [];
      setLocations(list);
      onLocationsCountChange?.(list.length);
    } catch (err) {
      showToast('Không thể tải địa điểm: ' + err.message, 'error');
    }
  }, [onLocationsCountChange, showToast]);

  const loadCampusPaths = useCallback(async () => {
    try {
      const res = await AdminAPI.getPaths();
      if (res && res.success) {
        setPaths(res.paths || []);
      }
    } catch (err) {
      console.warn('Lỗi tải danh sách lối đi nội bộ:', err);
    }
  }, []);

  const loadSosAlerts = useCallback(async () => {
    try {
      const res = await AdminAPI.getSosAlerts();
      if (!res.success) throw new Error(res.message);
      const list = res.alerts || [];
      setSosAlerts(list);
      const activeCount = list.filter((a) => !isSosResolved(a)).length;
      onUnresolvedSosCountChange?.(activeCount);
    } catch (err) {
      showToast('Không thể tải cảnh báo SOS: ' + err.message, 'error');
    }
  }, [onUnresolvedSosCountChange, showToast]);

  // Load initial data when page is active or refreshed
  useEffect(() => {
    if (isActive) {
      loadLocations();
      loadCampusPaths();
      loadSosAlerts();
      campusMapRef.current?.invalidateSize();
      sosMapRef.current?.invalidateSize();
    }
  }, [isActive, refreshSignal, loadLocations, loadCampusPaths, loadSosAlerts]);

  // Đồng bộ chế độ xem phụ khi chuyển sang tab 'locations' hoặc 'sos'
  useEffect(() => {
    if (!isActive) return;
    if (requestedViewMode === 'sos') {
      setSubTab('sos');
      setTimeout(() => {
        sosMapRef.current?.invalidateSize();
        sosMapRef.current?.scrollIntoView();
      }, 220);
    } else if (requestedViewMode === 'locations') {
      setSubTab('locations');
    }
  }, [isActive, requestedViewMode]);

  // Focus vào SOS alert cụ thể (từ Dashboard hoặc tìm kiếm)
  useEffect(() => {
    if (isActive && focusAlertRequest?.id) {
      setSubTab('sos');
      setTimeout(() => {
        sosMapRef.current?.focusAlert(focusAlertRequest.id);
      }, 260);
    }
  }, [isActive, focusAlertRequest]);

  // Nhận từ khóa tìm kiếm toàn cục
  useEffect(() => {
    if (initialSearchQuery !== undefined && initialSearchQuery !== '') {
      setLocSearch(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  // Realtime Socket.IO cho SOS Alerts
  useEffect(() => {
    const unsub1 = subscribeSocketEvent('new_sos', () => {
      if (AdminAPI.getToken()) loadSosAlerts();
    });
    const unsub2 = subscribeSocketEvent('sos_status_changed', () => {
      if (AdminAPI.getToken()) loadSosAlerts();
    });
    const unsub3 = subscribeSocketEvent('sos_deleted', () => {
      if (AdminAPI.getToken()) loadSosAlerts();
    });
    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  }, [loadSosAlerts]);

  // Filtered Locations
  const filteredLocations = useMemo(() => {
    const q = locSearch.toLowerCase().trim();
    return locations.filter((loc) => {
      if (locCategory !== 'Tất cả') {
        if (locCategory === 'WC') {
          const lCat = (loc.category || '').toLowerCase();
          const lName = (loc.name || '').toLowerCase();
          const lDesc = (loc.description || '').toLowerCase();
          if (lCat !== 'wc' && !lName.includes('wc') && !lDesc.includes('vệ sinh')) {
            return false;
          }
        } else if (loc.category !== locCategory) {
          return false;
        }
      }

      if (q) {
        const text = `${loc.name || ''} ${loc.building || ''} ${loc.floor || ''} ${loc.category || ''} ${loc.description || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [locations, locSearch, locCategory]);

  // Filtered SOS Alerts
  const displayedAlerts = useMemo(() => {
    return sosAlerts.filter((a) => {
      const resolved = isSosResolved(a);
      if (sosFilter === 'active') return !resolved;
      if (sosFilter === 'resolved') return resolved;
      return true;
    });
  }, [sosAlerts, sosFilter]);

  const activeSosCount = useMemo(
    () => sosAlerts.filter((a) => !isSosResolved(a)).length,
    [sosAlerts]
  );

  // ─────────────────────────────────────────────────────────────
  // HANDLERS: COORDINATE PICKING & LOCATION CRUD
  // ─────────────────────────────────────────────────────────────
  const cancelPickingCoords = useCallback(() => {
    setIsPickingMode(false);
    setPickingTargetId(null);
    setPickedCoords(null);
    setStagedFormData(null);
  }, []);

  const startPickingCoordinates = useCallback((targetId, initialData = null) => {
    setIsDrawingPathMode(false);
    setEditingPath(null);
    setIsPickingMode(true);
    setPickingTargetId(targetId || null);
    setStagedFormData(initialData);

    const lat = parseFloat(initialData?.lat) || TNU_CAMPUS_CENTER[0];
    const lng = parseFloat(initialData?.lng) || TNU_CAMPUS_CENTER[1];
    const formattedLat = lat.toFixed(8);
    const formattedLng = lng.toFixed(8);
    setPickedCoords({ lat: formattedLat, lng: formattedLng });

    campusMapRef.current?.flyTo(lat, lng, 18);
    showToast(
      `Chế độ chọn nhanh: Nhấp vào bản đồ hoặc kéo chốt ghim đỏ, sau đó nhấn "${
        targetId ? 'Lưu vị trí này ngay' : 'Áp dụng & Điền tiếp'
      }"!`,
      'info'
    );
  }, [showToast]);

  const handleOpenCreateLocation = () => {
    cancelPickingCoords();
    setEditingLocation(null);
    setStagedFormData(null);
    setLocationModalOpen(true);
  };

  const handleOpenEditLocation = (loc) => {
    cancelPickingCoords();
    setEditingLocation(loc);
    setStagedFormData(null);
    setLocationModalOpen(true);
  };

  const handleStartQuickMoveLocation = (loc) => {
    setEditingLocation(loc);
    startPickingCoordinates(loc.id, loc);
  };

  const handlePickCoordsFromModal = (formData) => {
    setLocationModalOpen(false);
    startPickingCoordinates(editingLocation?.id || null, formData);
  };

  const handleConfirmSavePickedCoords = async () => {
    const numLat = parseFloat(pickedCoords?.lat);
    const numLng = parseFloat(pickedCoords?.lng);
    if (!pickedCoords || isNaN(numLat) || isNaN(numLng)) {
      showToast('Vui lòng nhấp vào vị trí trên bản đồ trước khi lưu!', 'error');
      return;
    }

    if (pickingTargetId) {
      const loc = locations.find((l) => l.id === pickingTargetId);
      const payload = {
        name: stagedFormData?.name || loc?.name || '',
        category: stagedFormData?.category || loc?.category || 'Giảng đường',
        building: stagedFormData?.building || loc?.building || '',
        floor: stagedFormData?.floor || loc?.floor || '',
        description: stagedFormData?.description || loc?.description || '',
        color: stagedFormData?.color || loc?.color || '#3B82F6',
        icon: loc?.icon || 'map-pin',
        lat: numLat,
        lng: numLng,
      };

      try {
        await AdminAPI.updateLocation(pickingTargetId, payload);
        showToast(`Đã lưu vị trí mới thành công cho "${payload.name}"!`, 'success');
        const savedId = pickingTargetId;
        cancelPickingCoords();
        await loadLocations();
        onDataChanged?.();
        setTimeout(() => campusMapRef.current?.focusLocation(savedId), 150);
      } catch (err) {
        showToast('Lỗi lưu vị trí: ' + err.message, 'error');
      }
      return;
    }

    const updatedStaged = {
      ...(stagedFormData || {}),
      lat: numLat.toFixed(8),
      lng: numLng.toFixed(8),
    };
    setIsPickingMode(false);
    setPickedCoords(null);
    setStagedFormData(updatedStaged);
    setLocationModalOpen(true);
    showToast(
      `Đã lấy tọa độ: ${numLat.toFixed(6)}, ${numLng.toFixed(6)}. Nhấn "Lưu địa điểm" để hoàn tất!`,
      'success'
    );
  };

  const handleDeleteLocation = (loc) => {
    showConfirm(
      'Xóa địa điểm',
      `Bạn có chắc chắn muốn xóa địa điểm "${loc.name}" khỏi bản đồ trường?`,
      async () => {
        try {
          await AdminAPI.deleteLocation(loc.id);
          showToast('Đã xóa địa điểm thành công', 'info');
          await loadLocations();
          onDataChanged?.();
        } catch (err) {
          showToast('Lỗi khi xóa địa điểm: ' + err.message, 'error');
        }
      }
    );
  };

  // ─────────────────────────────────────────────────────────────
  // HANDLERS: MULTI-BRANCH CAMPUS PATH EDITOR
  // ─────────────────────────────────────────────────────────────
  const handleToggleDrawPathMode = () => {
    if (isDrawingPathMode) {
      setIsDrawingPathMode(false);
      setEditingPath(null);
      setDrawingBranches([[]]);
      setCurrentBranchIndex(0);
      return;
    }
    if (isPickingMode) cancelPickingCoords();

    setIsDrawingPathMode(true);
    setEditingPath(null);
    setDrawingBranches([[]]);
    setCurrentBranchIndex(0);
    showToast(
      'Đã kích hoạt chế độ tự vẽ! Bạn có thể vẽ nhánh chính, bấm [+ Nhánh mới] để rẽ thêm nhiều nhánh khác.',
      'info'
    );
  };

  const handleAddPointToDrawing = useCallback(
    (pt) => {
      setDrawingBranches((prev) =>
        prev.map((branch, idx) => (idx === currentBranchIndex ? [...branch, pt] : branch))
      );
    },
    [currentBranchIndex]
  );

  const handleStartNewBranch = () => {
    const curBranch = drawingBranches[currentBranchIndex];
    if (!curBranch || curBranch.length < 2) {
      showToast('Nhánh hiện tại cần có ít nhất 2 điểm trước khi tạo nhánh mới!', 'warning');
      return;
    }
    const nextIdx = drawingBranches.length;
    setDrawingBranches((prev) => [...prev, []]);
    setCurrentBranchIndex(nextIdx);
    showToast(
      `Đã chốt Nhánh ${nextIdx}! Hãy nhấp để vẽ Nhánh ${nextIdx + 1} (bạn có thể nhấp vào mốc cũ trên bản đồ để rẽ nhánh từ đó).`,
      'info'
    );
  };

  const handleSwitchDrawingBranch = (bIdx) => {
    if (bIdx < 0 || bIdx >= drawingBranches.length) return;
    setCurrentBranchIndex(bIdx);
    showToast(
      `Đang chọn Nhánh ${bIdx + 1} (${(drawingBranches[bIdx] || []).length} mốc)`,
      'info'
    );
  };

  const handleConfirmDeleteDrawingBranch = (targetIdx) => {
    const idx = targetIdx !== undefined && targetIdx !== null ? targetIdx : currentBranchIndex;
    if (idx < 0 || idx >= drawingBranches.length) return;

    const branchPts = (drawingBranches[idx] || []).length;
    showConfirm(
      'Xác nhận xóa nhánh',
      `Bạn có chắc chắn muốn xóa Nhánh ${idx + 1} (${branchPts} mốc)? Hành động này sẽ loại bỏ hoàn toàn nhánh này khỏi mạng lưới đường đi.`,
      () => {
        if (drawingBranches.length <= 1) {
          setDrawingBranches([[]]);
          setCurrentBranchIndex(0);
          showToast('Đã xóa toàn bộ điểm mốc của Nhánh 1.', 'info');
          return;
        }
        const nextBranches = drawingBranches.filter((_, i) => i !== idx);
        setDrawingBranches(nextBranches);
        setCurrentBranchIndex(Math.min(idx, nextBranches.length - 1));
        showToast(
          `Đã xóa Nhánh ${idx + 1} (${branchPts} mốc)! Hiện còn ${nextBranches.length} nhánh.`,
          'info'
        );
      }
    );
  };

  const handleUndoLastPathPoint = () => {
    const curBranch = drawingBranches[currentBranchIndex] || [];
    if (curBranch.length > 0) {
      setDrawingBranches((prev) =>
        prev.map((b, idx) => (idx === currentBranchIndex ? b.slice(0, -1) : b))
      );
    } else if (currentBranchIndex > 0) {
      setDrawingBranches((prev) => {
        const popped = prev.slice(0, -1);
        const prevIdx = popped.length - 1;
        return popped.map((b, i) => (i === prevIdx ? b.slice(0, -1) : b));
      });
      setCurrentBranchIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const handleOpenSavePathModal = () => {
    const validBranches = drawingBranches.filter((b) => b && b.length >= 2);
    if (validBranches.length === 0) {
      showToast('Vui lòng vẽ ít nhất 1 nhánh có từ 2 điểm mốc trở lên!', 'warning');
      return;
    }
    setSavePathModalOpen(true);
  };

  const handleEditSavedPath = (pathId, targetBranchIndex = 0) => {
    const p = paths.find((item) => item.id === pathId);
    if (!p) return;

    setManagePathsModalOpen(false);
    const branches = getPathBranches(p.coordinates);
    const clonedBranches =
      branches.length > 0 ? branches.map((b) => b.map((pt) => [pt[0], pt[1]])) : [[]];

    setIsDrawingPathMode(true);
    setEditingPath(p);
    setDrawingBranches(clonedBranches);
    setCurrentBranchIndex(Math.min(Math.max(0, targetBranchIndex), clonedBranches.length - 1));

    const allBounds = clonedBranches.flat();
    if (allBounds.length > 0) {
      setTimeout(() => campusMapRef.current?.fitPoints(allBounds), 150);
    }

    showToast(
      `Đang chỉnh sửa: "${p.name}" (${clonedBranches.length} nhánh). Nhấp trực tiếp vào nhánh bất kỳ trên bản đồ để chọn hoặc xóa nhánh đó.`,
      'info'
    );
  };

  const handleDeleteSavedPath = (pathId, pathName) => {
    showConfirm(
      'Xóa tuyến đường',
      `Bạn có chắc chắn muốn xóa tuyến đường "${pathName}" khỏi bản đồ trường?`,
      async () => {
        try {
          await AdminAPI.deletePath(pathId);
          showToast('Đã xóa tuyến đường thành công', 'info');
          await loadCampusPaths();
        } catch (err) {
          showToast('Lỗi khi xóa: ' + err.message, 'error');
        }
      }
    );
  };

  const handleDeleteBranchFromSavedPath = (pathId, branchIndex) => {
    const p = paths.find((x) => x.id === pathId);
    if (!p) return;
    const branches = getPathBranches(p.coordinates);
    if (branchIndex < 0 || branchIndex >= branches.length) return;

    const bDist = calculateBranchDistance(branches[branchIndex]);
    const bPts = branches[branchIndex].length;

    showConfirm(
      'Xóa một nhánh của tuyến đường',
      `Bạn có chắc chắn muốn xóa Nhánh ${branchIndex + 1} (${bPts} mốc, ${bDist}m) khỏi tuyến "${p.name}"?`,
      async () => {
        try {
          const nextBranches = branches.filter((_, idx) => idx !== branchIndex);
          if (nextBranches.length === 0) {
            await AdminAPI.deletePath(pathId);
            showToast('Tuyến đường không còn nhánh nào nên đã được xóa', 'info');
          } else {
            const newCoords = nextBranches.length === 1 ? nextBranches[0] : nextBranches;
            await AdminAPI.updatePath(pathId, {
              name: p.name,
              path_type: p.path_type,
              coordinates: newCoords,
            });
            showToast(`Đã xóa Nhánh ${branchIndex + 1} của "${p.name}"!`, 'success');
          }
          await loadCampusPaths();
        } catch (err) {
          showToast('Lỗi khi xóa nhánh: ' + err.message, 'error');
        }
      }
    );
  };

  const handleResetDefaultPaths = () => {
    showConfirm(
      'Khôi phục mạng lưới lối đi chuẩn',
      'Hành động này sẽ thiết lập lại các tuyến đường và lối đi bộ chính mặc định trong khuôn viên Trường ĐH Tây Nguyên. Bạn có muốn tiếp tục?',
      async () => {
        try {
          const res = await AdminAPI.resetPaths();
          showToast(res.message || 'Khôi phục các tuyến đường mẫu thành công!', 'success');
          await loadCampusPaths();
        } catch (err) {
          showToast('Lỗi khôi phục: ' + err.message, 'error');
        }
      }
    );
  };

  // ─────────────────────────────────────────────────────────────
  // HANDLERS: SOS ALERTS CRUD
  // ─────────────────────────────────────────────────────────────
  const handleConfirmResolveSos = (id) => {
    showConfirm(
      'Xác nhận xử lý SOS',
      'Đánh dấu cảnh báo khẩn cấp này là "Đã xử lý an toàn"? Sinh viên sẽ nhận được cập nhật trạng thái hỗ trợ trên ứng dụng.',
      async () => {
        try {
          await AdminAPI.updateSosStatus(id, 'Đã xử lý');
          showToast('Đã xử lý cảnh báo SOS an toàn', 'success');
          await loadSosAlerts();
          onDataChanged?.();
        } catch (err) {
          showToast('Lỗi khi cập nhật trạng thái: ' + err.message, 'error');
        }
      }
    );
  };

  const handleConfirmDeleteSos = (id) => {
    showConfirm(
      'Xóa cảnh báo SOS',
      'Bạn có chắc chắn muốn xóa cảnh báo này khỏi lịch sử hệ thống?',
      async () => {
        try {
          await AdminAPI.deleteSosAlert(id);
          showToast('Đã xóa cảnh báo SOS', 'success');
          await loadSosAlerts();
          onDataChanged?.();
        } catch (err) {
          showToast('Lỗi khi xóa: ' + err.message, 'error');
        }
      }
    );
  };

  if (!isActive) return null;

  const pickingTargetLoc = pickingTargetId
    ? locations.find((l) => l.id === pickingTargetId)
    : null;
  const pickingTargetName =
    stagedFormData?.name ||
    pickingTargetLoc?.name ||
    (pickingTargetId ? `Địa điểm #${pickingTargetId}` : 'Địa điểm mới');

  return (
    <section id="tab-locations" className="space-y-5 animate-fade-in">
      {/* HÀNG TRÊN: 2 BẢN ĐỒ CẠNH NHAU */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <CampusMapCard
          ref={campusMapRef}
          locations={locations}
          filteredLocations={filteredLocations}
          categoryFilter={locCategory}
          paths={paths}
          isPickingMode={isPickingMode}
          pickingTargetName={pickingTargetName}
          pickingTargetId={pickingTargetId}
          pickedCoords={pickedCoords}
          onPickedCoordsChange={setPickedCoords}
          onConfirmSavePickedCoords={handleConfirmSavePickedCoords}
          onCancelPickingCoords={cancelPickingCoords}
          isDrawingPathMode={isDrawingPathMode}
          drawingBranches={drawingBranches}
          currentBranchIndex={currentBranchIndex}
          onToggleDrawPathMode={handleToggleDrawPathMode}
          onAddPointToDrawing={handleAddPointToDrawing}
          onSwitchDrawingBranch={handleSwitchDrawingBranch}
          onStartNewBranch={handleStartNewBranch}
          onUndoLastPathPoint={handleUndoLastPathPoint}
          onConfirmDeleteDrawingBranch={handleConfirmDeleteDrawingBranch}
          onOpenSavePathModal={handleOpenSavePathModal}
          onCancelDrawPathMode={() => {
            setIsDrawingPathMode(false);
            setEditingPath(null);
            setDrawingBranches([[]]);
            setCurrentBranchIndex(0);
          }}
          onOpenCreateLocation={handleOpenCreateLocation}
          onStartQuickMoveLocation={handleStartQuickMoveLocation}
          onOpenEditLocation={handleOpenEditLocation}
          onDeleteLocation={handleDeleteLocation}
          onOpenManagePaths={() => setManagePathsModalOpen(true)}
          onEditSavedPath={handleEditSavedPath}
          onDeleteSavedPath={handleDeleteSavedPath}
          zoom={zoom}
          isActive={isActive}
        />

        <SosMapCard
          ref={sosMapRef}
          alerts={sosAlerts}
          locations={locations}
          filter={sosFilter}
          onFilterChange={setSosFilter}
          onRefreshAlerts={loadSosAlerts}
          onConfirmResolve={handleConfirmResolveSos}
          zoom={zoom}
          isActive={isActive}
        />
      </div>

      {/* HÀNG DƯỚI: BẢNG DỮ LIỆU SOS & ĐỊA ĐIỂM */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Thanh điều hướng Sub-tabs */}
        <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl w-full sm:w-auto">
            <button
              type="button"
              id="panelTabBtn-sos"
              onClick={() => setSubTab('sos')}
              className={`flex-1 sm:flex-initial py-2 px-3.5 rounded-lg text-xs transition flex items-center justify-center gap-2 cursor-pointer ${
                subTab === 'sos'
                  ? 'font-bold bg-white text-red-600 shadow-xs'
                  : 'font-semibold text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-4 h-4 text-red-600" />
              <span>Báo Động Cứu Hộ SOS 24/7</span>
              {activeSosCount > 0 && (
                <span
                  id="panelSosBadge"
                  className="px-2 py-0.5 bg-red-600 text-white rounded-full text-[10px] font-extrabold animate-pulse"
                >
                  {activeSosCount}
                </span>
              )}
            </button>

            <button
              type="button"
              id="panelTabBtn-locations"
              onClick={() => setSubTab('locations')}
              className={`flex-1 sm:flex-initial py-2 px-3.5 rounded-lg text-xs transition flex items-center justify-center gap-2 cursor-pointer ${
                subTab === 'locations'
                  ? 'font-bold bg-white text-emerald-700 shadow-xs'
                  : 'font-semibold text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="w-4 h-4 text-emerald-600" />
              <span>Quản Lý Địa Điểm Khuôn Viên</span>
              <span
                id="panelLocationsBadge"
                className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold"
              >
                {locations.length}
              </span>
            </button>
          </div>

          <div className="text-xs text-slate-500 flex items-center gap-2 justify-end">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 rounded-full text-[11px] font-medium shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Đồng bộ GPS &amp; Dữ liệu thời gian thực
            </span>
          </div>
        </div>

        {/* BẢNG 1: TRỰC BAN CỨU HỘ SOS KHẨN CẤP */}
        {subTab === 'sos' && (
          <div id="panelContent-sos">
            <div className="p-3.5 sm:p-4 border-b border-slate-100 bg-red-50/30 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 sos-pulse">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-sm font-black text-red-900">
                    Danh Sách Cảnh Báo Cứu Hộ SOS 24/7
                  </h5>
                  <p className="text-[11px] text-red-700/80">
                    Chi tiết sinh viên gửi tín hiệu, số điện thoại liên lạc &amp; tọa độ cần trợ
                    giúp
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={loadSosAlerts}
                  className="px-3 py-1.5 bg-white border border-red-200 text-red-700 hover:bg-red-50 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  title="Tải lại danh sách cảnh báo SOS"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Cập nhật danh sách</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto overflow-y-auto custom-scroll max-h-[480px]">
              <table className="w-full text-left admin-table text-xs">
                <thead className="sticky top-0 bg-slate-50/95 backdrop-blur-xs z-10">
                  <tr>
                    <th className="w-12 text-center">STT</th>
                    <th className="min-w-[180px]">Sinh Viên Gặp Nạn</th>
                    <th className="min-w-[130px]">Trạng Thái</th>
                    <th className="min-w-[150px]">Số Điện Thoại Khẩn</th>
                    <th className="min-w-[220px]">Vị Trí &amp; Tọa Độ GPS</th>
                    <th className="min-w-[140px]">Thời Điểm</th>
                    <th className="min-w-[140px] text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody id="sosTableBody">
                  {displayedAlerts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <ShieldCheck className="w-10 h-10 mx-auto mb-2 text-emerald-500 opacity-80" />
                        <p className="text-sm font-semibold text-slate-700">
                          Không có cảnh báo trong bộ lọc
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {sosFilter === 'active'
                            ? 'Hiện không có cảnh báo SOS nào đang cần cứu hộ'
                            : 'Không tìm thấy dữ liệu cảnh báo'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    displayedAlerts.map((a, idx) => {
                      const lat = a.latitude || a.vi_do;
                      const lng = a.longitude || a.kinh_do;
                      const hasCoords = Boolean(lat && lng);
                      const phone = a.so_dien_thoai || a.phone;
                      const resolved = isSosResolved(a);

                      return (
                        <tr
                          key={a.id}
                          className={`hover:bg-slate-50 transition border-b border-slate-100 ${
                            resolved ? 'bg-white' : 'bg-red-50/20'
                          }`}
                        >
                          <td
                            className={`text-center font-bold text-xs ${
                              resolved ? 'text-slate-400' : 'text-red-600'
                            }`}
                          >
                            {idx + 1}
                          </td>
                          <td>
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                {!resolved && (
                                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                                )}
                                <p className="font-bold text-xs sm:text-sm text-slate-900">
                                  {a.ho_ten || 'Sinh viên'}
                                </p>
                              </div>
                              <p className="font-mono text-xs font-bold text-brand-800">
                                MSSV: {a.mssv || 'N/A'}
                              </p>
                              <p className="text-[11px] text-slate-400">{a.lop || ''}</p>
                            </div>
                          </td>
                          <td>
                            {resolved ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold">
                                <ShieldCheck className="w-3.5 h-3.5" /> Đã xử lý
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-bold">
                                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" /> Cần
                                cứu hộ
                              </span>
                            )}
                          </td>
                          <td>
                            {phone ? (
                              <a
                                href={`tel:${phone}`}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs font-bold border border-emerald-200 transition"
                              >
                                <PhoneCall className="w-3.5 h-3.5" />
                                {phone}
                              </a>
                            ) : (
                              <span className="text-xs text-slate-400">Chưa có SĐT</span>
                            )}
                          </td>
                          <td>
                            <div className="space-y-1">
                              <p className="text-xs font-semibold text-slate-800">
                                {a.location_name || a.location || a.vi_tri || 'Trong khuôn viên trường'}
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => sosMapRef.current?.focusAlert(a.id)}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 bg-red-50 hover:bg-red-100 px-2 py-0.5 rounded border border-red-200 transition cursor-pointer"
                                >
                                  <Crosshair className="w-3 h-3" /> Xem trên bản đồ SOS
                                </button>
                                {hasCoords && (
                                  <a
                                    href={`https://www.google.com/maps?q=${lat},${lng}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-500 hover:text-brand-800 hover:underline"
                                  >
                                    <ExternalLink className="w-3 h-3" />({Number(lat).toFixed(4)},{' '}
                                    {Number(lng).toFixed(4)})
                                  </a>
                                )}
                              </div>
                              {a.message && (
                                <p className="text-xs text-red-600 italic">&ldquo;{a.message}&rdquo;</p>
                              )}
                            </div>
                          </td>
                          <td className="text-xs text-slate-500 whitespace-nowrap font-medium">
                            {formatDateTime(a.created_at)}
                          </td>
                          <td className="text-right">
                            <div className="inline-flex items-center gap-1.5 ml-auto">
                              {!resolved ? (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmResolveSos(a.id)}
                                  title="Đánh dấu đã xử lý an toàn"
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  Xử lý
                                </button>
                              ) : (
                                <span className="px-2 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-1">
                                  <CheckCheck className="w-3.5 h-3.5" />
                                  An toàn
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteSos(a.id)}
                                title="Xóa cảnh báo"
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
        )}

        {/* BẢNG 2: QUẢN LÝ ĐỊA ĐIỂM KHUÔN VIÊN */}
        {subTab === 'locations' && (
          <div id="panelContent-locations">
            <div className="p-3.5 sm:p-4 border-b border-slate-100 space-y-2.5">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="text-sm font-bold text-slate-800">
                      Danh Sách Mốc Địa Điểm Khuôn Viên
                    </h5>
                    <p className="text-[11px] text-slate-400">
                      Quản lý định vị, tọa độ GPS các tòa nhà, giảng đường, hiệu bộ &amp; tiện ích
                    </p>
                  </div>
                </div>
                <div
                  id="locationsTableCount"
                  className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-full whitespace-nowrap self-start sm:self-auto"
                >
                  Hiển thị {filteredLocations.length} / {locations.length} địa điểm
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    id="locationSearchInput"
                    value={locSearch}
                    onChange={(e) => setLocSearch(e.target.value)}
                    placeholder="Tìm tên địa điểm, tòa nhà, khoa viện..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 bg-slate-50/50"
                  />
                </div>

                <div className="w-full sm:w-48">
                  <select
                    id="locationCategoryFilter"
                    value={locCategory}
                    onChange={(e) => setLocCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {LOCATION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleOpenCreateLocation}
                  className="px-3.5 py-1.5 bg-brand-800 hover:bg-brand-900 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-sm whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Thêm địa điểm mới</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto overflow-y-auto custom-scroll max-h-[480px]">
              <table className="w-full text-left admin-table text-xs">
                <thead className="sticky top-0 bg-slate-50/95 backdrop-blur-xs z-10">
                  <tr>
                    <th className="w-14">ID</th>
                    <th className="min-w-[200px]">Tên Địa Điểm &amp; Mô Tả</th>
                    <th className="min-w-[150px]">Tòa Nhà / Vị Trí</th>
                    <th className="min-w-[130px]">Phân Loại</th>
                    <th className="min-w-[150px]">Tọa Độ GPS</th>
                    <th className="min-w-[130px] text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody id="locationsTableBody">
                  {filteredLocations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
                          <MapPinOff className="w-6 h-6" />
                        </div>
                        <p className="font-semibold text-sm">Không tìm thấy địa điểm nào phù hợp</p>
                        <p className="text-xs text-slate-400 mt-1">
                          Vui lòng thay đổi từ khóa hoặc bộ lọc danh mục
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredLocations.map((loc) => {
                      const pinColor = loc.color || '#3B82F6';
                      const lat = Number(loc.lat || 0).toFixed(6);
                      const lng = Number(loc.lng || 0).toFixed(6);

                      return (
                        <tr
                          key={loc.id}
                          className="hover:bg-slate-50/80 transition-colors border-b border-slate-100"
                        >
                          <td className="p-4 font-mono text-xs font-bold text-slate-500">
                            <span className="px-2 py-1 bg-slate-100 rounded-lg">#{loc.id}</span>
                          </td>
                          <td className="p-4">
                            <div className="flex items-start gap-2.5">
                              <div
                                className="w-3.5 h-3.5 rounded-full mt-1 shrink-0 shadow-sm"
                                style={{ backgroundColor: pinColor }}
                              />
                              <div>
                                <span
                                  onClick={() => campusMapRef.current?.focusLocation(loc.id)}
                                  className="font-bold text-slate-900 text-sm hover:text-brand-800 cursor-pointer block"
                                >
                                  {loc.name}
                                </span>
                                {loc.description && (
                                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-1 italic">
                                    {loc.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="text-xs text-slate-700">
                              <span className="font-semibold">{loc.building || 'Chưa đặt'}</span>
                              {loc.floor && (
                                <span className="text-slate-400 block text-[11px]">{loc.floor}</span>
                              )}
                            </div>
                          </td>
                          <td className="p-4">
                            <span
                              className="px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1"
                              style={{
                                backgroundColor: `${pinColor}15`,
                                color: pinColor,
                                border: `1px solid ${pinColor}30`,
                              }}
                            >
                              {loc.category || 'Khác'}
                            </span>
                          </td>
                          <td className="p-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => campusMapRef.current?.focusLocation(loc.id)}
                              title="Nhấp để xem trên bản đồ"
                              className="px-2 py-1 bg-slate-100 hover:bg-blue-50 hover:text-brand-800 rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Crosshair className="w-3.5 h-3.5 text-blue-500" />
                              <span>
                                {lat}, {lng}
                              </span>
                            </button>
                          </td>
                          <td className="p-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleStartQuickMoveLocation(loc)}
                                title="Chọn nhanh tọa độ mới trên bản đồ"
                                className="p-2 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                              >
                                <Crosshair className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => campusMapRef.current?.focusLocation(loc.id)}
                                title="Định vị trên bản đồ"
                                className="p-2 text-slate-500 hover:text-brand-800 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                              >
                                <MapIcon className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditLocation(loc)}
                                title="Chỉnh sửa thông tin & tọa độ"
                                className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLocation(loc)}
                                title="Xóa địa điểm"
                                className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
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
        )}
      </div>

      {/* Modals */}
      <LocationModal
        open={locationModalOpen}
        editingLocation={editingLocation}
        initialFormData={stagedFormData}
        onClose={() => setLocationModalOpen(false)}
        onPickCoordsFromMap={handlePickCoordsFromModal}
        onSaved={async () => {
          await loadLocations();
          onDataChanged?.();
        }}
      />

      <SavePathModal
        open={savePathModalOpen}
        editingPath={editingPath}
        drawingBranches={drawingBranches}
        savedPathsCount={paths.length}
        onClose={() => setSavePathModalOpen(false)}
        onSaved={async () => {
          setSavePathModalOpen(false);
          setIsDrawingPathMode(false);
          setEditingPath(null);
          setDrawingBranches([[]]);
          setCurrentBranchIndex(0);
          await loadCampusPaths();
        }}
      />

      <ManagePathsModal
        open={managePathsModalOpen}
        paths={paths}
        onClose={() => setManagePathsModalOpen(false)}
        onFocusPath={(id) => {
          setManagePathsModalOpen(false);
          const pathItem = paths.find((x) => x.id === id);
          if (pathItem) {
            setTimeout(() => campusMapRef.current?.focusPath(pathItem), 150);
          }
        }}
        onEditPath={handleEditSavedPath}
        onDeletePath={handleDeleteSavedPath}
        onDeleteBranch={handleDeleteBranchFromSavedPath}
        onResetDefaultPaths={handleResetDefaultPaths}
      />
    </section>
  );
}
