import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import L from 'leaflet';
import {
  Plus,
  PenTool,
  Footprints,
  Crosshair,
  GitBranch,
  Trash2,
  Undo,
  Check,
} from 'lucide-react';
import {
  TNU_CAMPUS_CENTER,
  TNU_CAMPUS_BOUNDARY,
  TNU_CAMPUS_GATES,
  BRANCH_COLORS,
  getPathBranches,
  calculateBranchDistance,
  calculatePathDistance,
  checkCrossesWall,
  findSnapCoordinate,
} from '../../constants/campusData';
import { escapeHtml } from '../../utils/formatters';
import { useToast } from '../../context/ToastContext';

/**
 * Bản Đồ Địa Điểm & Mạng Lưới Lối Đi Khuôn Viên (bên trái)
 * Lưu ý: Không vẽ marker SOS lên Bản đồ khuôn viên nữa —
 * toàn bộ tín hiệu SOS được hiển thị độc quyền bên Bản Đồ Trực Ban Cứu Hộ SOS 24/7 (SosMapCard).
 */
export const CampusMapCard = forwardRef(function CampusMapCard(
  {
    locations,
    filteredLocations,
    categoryFilter,
    paths,
    isPickingMode,
    pickingTargetName,
    pickingTargetId,
    pickedCoords,
    onPickedCoordsChange,
    onConfirmSavePickedCoords,
    onCancelPickingCoords,
    isDrawingPathMode,
    drawingBranches,
    currentBranchIndex,
    onToggleDrawPathMode,
    onAddPointToDrawing,
    onSwitchDrawingBranch,
    onStartNewBranch,
    onUndoLastPathPoint,
    onConfirmDeleteDrawingBranch,
    onOpenSavePathModal,
    onCancelDrawPathMode,
    onOpenCreateLocation,
    onStartQuickMoveLocation,
    onOpenEditLocation,
    onDeleteLocation,
    onOpenManagePaths,
    onEditSavedPath,
    onDeleteSavedPath,
    zoom,
    isActive,
  },
  ref
) {
  const { showToast } = useToast();

  const cardRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const locationMarkersRef = useRef([]);
  const pathLayersRef = useRef([]);
  const drawingPolylinesRef = useRef([]);
  const drawingMarkersRef = useRef([]);
  const pickerMarkerRef = useRef(null);
  const focusedPathLayersRef = useRef([]);

  const [mapType, setMapType] = useState('roadmap');
  const [savingPicked, setSavingPicked] = useState(false);

  // Ref lưu state & callbacks mới nhất để Leaflet event listeners không bị stale closure
  const latestRef = useRef({});
  latestRef.current = {
    isDrawingPathMode,
    drawingBranches,
    currentBranchIndex,
    paths,
    isPickingMode,
    onPickedCoordsChange,
    onAddPointToDrawing,
    onSwitchDrawingBranch,
    onConfirmDeleteDrawingBranch,
    onStartQuickMoveLocation,
    onOpenEditLocation,
    onDeleteLocation,
    onEditSavedPath,
    onDeleteSavedPath,
    showToast,
  };

  useImperativeHandle(ref, () => ({
    invalidateSize() {
      if (mapRef.current) {
        setTimeout(() => mapRef.current?.invalidateSize(), 150);
      }
    },
    focusLocation(id) {
      const loc = locations.find((l) => l.id === id);
      if (!loc || !mapRef.current) return;
      const lat = parseFloat(loc.lat);
      const lng = parseFloat(loc.lng);
      if (isNaN(lat) || isNaN(lng)) return;

      mapRef.current.flyTo([lat, lng], 19, { duration: 1.2 });
      const marker = locationMarkersRef.current.find((m) => m.locationId === id);
      if (marker) {
        setTimeout(() => marker.openPopup(), 1200);
      }
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    focusPath(pathItem) {
      const map = mapRef.current;
      if (!pathItem || !map) return;

      focusedPathLayersRef.current.forEach((l) => map.removeLayer(l));
      focusedPathLayersRef.current = [];

      const branches = getPathBranches(pathItem.coordinates);
      if (branches.length === 0) return;

      const allPoints = branches.flat();
      map.fitBounds(allPoints, { padding: [60, 60], maxZoom: 19 });

      const color =
        pathItem.path_type === 'main_road'
          ? '#3B82F6'
          : pathItem.path_type === 'secondary_road'
          ? '#8B5CF6'
          : '#10B981';
      const dist = calculatePathDistance(pathItem.coordinates);
      const typeText =
        pathItem.path_type === 'walkway'
          ? 'Lối đi bộ'
          : pathItem.path_type === 'main_road'
          ? 'Trục chính'
          : 'Đường nội bộ';

      branches.forEach((branch, idx) => {
        const poly = L.polyline(branch, {
          color,
          weight: 5,
          opacity: 0.95,
          dashArray: pathItem.path_type === 'walkway' ? '6, 8' : null,
        }).addTo(map);
        focusedPathLayersRef.current.push(poly);

        if (idx === 0) {
          const popupEl = document.createElement('div');
          popupEl.className = 'p-1 font-sans text-slate-800';
          popupEl.style.minWidth = '200px';
          popupEl.innerHTML = `
            <div class="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-100">
              <span class="px-2 py-0.5 rounded text-[10px] font-bold" style="background-color: ${color}20; color: ${color};">${typeText}</span>
              <span class="text-[11px] font-semibold text-slate-400">#${pathItem.id}</span>
            </div>
            <h5 class="text-xs font-bold text-slate-900 mb-1">${escapeHtml(pathItem.name)}</h5>
            <div class="text-[11px] text-slate-500 mb-2">
              ${branches.length > 1 ? `<b>${branches.length}</b> nhánh • ` : ''}<b>${allPoints.length}</b> mốc • Dài: <b class="text-emerald-700">${dist}m</b>
            </div>
            <div class="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
              <button type="button" data-action="edit-preview" class="text-xs text-brand-800 hover:text-brand-900 font-bold hover:underline cursor-pointer">Sửa tuyến này</button>
              <button type="button" data-action="hide-preview" class="text-xs text-slate-500 hover:text-slate-700 font-bold hover:underline cursor-pointer">Ẩn</button>
            </div>
          `;
          popupEl.querySelector('[data-action="edit-preview"]')?.addEventListener('click', () => {
            poly.closePopup();
            focusedPathLayersRef.current.forEach((l) => map.removeLayer(l));
            focusedPathLayersRef.current = [];
            latestRef.current.onEditSavedPath?.(pathItem.id, 0);
          });
          popupEl.querySelector('[data-action="hide-preview"]')?.addEventListener('click', () => {
            focusedPathLayersRef.current.forEach((l) => map.removeLayer(l));
            focusedPathLayersRef.current = [];
          });
          poly.bindPopup(popupEl);
          setTimeout(() => poly.openPopup(), 400);
        }
      });
    },
    flyTo(lat, lng, targetZoom = 18) {
      if (mapRef.current) {
        mapRef.current.flyTo([lat, lng], targetZoom, { duration: 0.8 });
      }
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    fitPoints(points) {
      if (mapRef.current && Array.isArray(points) && points.length > 0) {
        mapRef.current.fitBounds(points, { padding: [50, 50], animate: true });
      }
    },
  }));

  // 1. Khởi tạo Leaflet Map 1 lần
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: TNU_CAMPUS_CENTER,
      zoom: 17,
      minZoom: 15,
      maxZoom: 20,
      zoomControl: true,
      attributionControl: false,
    });
    mapRef.current = map;

    // Vẽ tường bao khuôn viên & 3 cổng trường
    const closedBoundary = TNU_CAMPUS_BOUNDARY.concat([TNU_CAMPUS_BOUNDARY[0]]);
    L.polyline(closedBoundary, { color: '#0F172A', weight: 6.5, opacity: 0.95 }).addTo(map);
    L.polyline(closedBoundary, {
      color: '#475569',
      weight: 3.5,
      opacity: 0.95,
      dashArray: '8, 12',
    }).addTo(map);

    TNU_CAMPUS_GATES.forEach((g) => {
      const borderColor =
        g.id === 'back_gate' ? '#3B82F6' : g.id === 'hospital_gate' ? '#EF4444' : '#10B981';
      const gateIcon = L.divIcon({
        className: 'custom-campus-marker',
        html: `
          <div style="
            background: #0F172A; color: #FFFFFF; font-weight: 800; font-size: 11px;
            padding: 4px 8px; border-radius: 12px; border: 2px solid ${borderColor};
            box-shadow: 0 3px 8px rgba(0,0,0,0.4); display: inline-flex;
            align-items: center; gap: 4px; white-space: nowrap; transform: translate(-50%, -50%);
          ">
            <svg style="width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2.2;display:inline-block;" viewBox="0 0 24 24"><path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 9h.01M9 15h.01"/></svg>
            <span>${escapeHtml(g.name)}</span>
          </div>
        `,
        iconSize: [0, 0],
      });
      L.marker(g.gatePoint, { icon: gateIcon, zIndexOffset: 850 })
        .addTo(map)
        .bindPopup(
          `<div class="p-1 font-sans text-slate-800 text-xs">
            <div class="font-bold text-sm mb-1 text-slate-900">${escapeHtml(g.name)}</div>
            <p class="text-slate-600">Cổng ra vào trường ĐH Tây Nguyên</p>
          </div>`
        );
    });

    // Click handler dùng latestRef để luôn lấy state mới nhất
    map.on('click', (e) => {
      const cur = latestRef.current;
      if (cur.isDrawingPathMode) {
        let lat = Number(e.latlng.lat);
        let lng = Number(e.latlng.lng);
        let isSnapped = false;

        const snapped = findSnapCoordinate(e.latlng, cur.drawingBranches, cur.paths, 14);
        if (snapped) {
          lat = snapped[0];
          lng = snapped[1];
          isSnapped = true;
        } else {
          lat = Number(lat.toFixed(7));
          lng = Number(lng.toFixed(7));
        }

        const pt = [lat, lng];
        const currentBranch = cur.drawingBranches[cur.currentBranchIndex] || [];
        if (currentBranch.length > 0) {
          const last = currentBranch[currentBranch.length - 1];
          if (Math.abs(last[0] - pt[0]) < 0.000005 && Math.abs(last[1] - pt[1]) < 0.000005) {
            return;
          }
          if (checkCrossesWall(last, pt)) {
            cur.showToast?.(
              'Lưu ý: Đoạn đường vẽ cắt qua ranh giới tường bao khuôn viên trường.',
              'warning'
            );
          }
        }

        if (isSnapped) {
          cur.showToast?.('Đã bắt điểm vào giao lộ', 'info');
        }
        cur.onAddPointToDrawing?.(pt);
        return;
      }

      // Chế độ chọn tọa độ địa điểm thông thường
      const lat = Number(e.latlng.lat).toFixed(8);
      const lng = Number(e.latlng.lng).toFixed(8);
      cur.onPickedCoordsChange?.({ lat, lng });
      cur.showToast?.(
        `Đã chọn tọa độ trên bản đồ: ${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`,
        'info'
      );
    });

    setTimeout(() => map.invalidateSize(), 250);

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, []);

  // 2. Cập nhật Tile Layer (2D / Vệ tinh)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl =
      mapType === 'satellite'
        ? 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}'
        : 'https://mt1.google.com/vt/lyrs=m&apistyle=s.t:3|p.v:off|s.t:4|p.v:off&x={x}&y={y}&z={z}';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    }).addTo(map);
  }, [mapType]);

  // 3. Invalidate size khi tab active hoặc zoom thay đổi
  useEffect(() => {
    if (isActive && mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 200);
    }
  }, [isActive, zoom]);

  // 4. Cursor crosshair khi vẽ đường
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.getContainer().style.cursor = isDrawingPathMode ? 'crosshair' : '';
    }
  }, [isDrawingPathMode]);

  // 5. Render Markers các địa điểm khuôn viên
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    locationMarkersRef.current.forEach((m) => map.removeLayer(m));
    locationMarkersRef.current = [];

    const bounds = [];

    filteredLocations.forEach((loc) => {
      const lat = parseFloat(loc.lat);
      const lng = parseFloat(loc.lng);
      if (isNaN(lat) || isNaN(lng)) return;

      bounds.push([lat, lng]);
      const pinColor = loc.color || '#3B82F6';
      const customIcon = L.divIcon({
        className: 'custom-campus-marker',
        html: `
          <div style="
            background-color: ${pinColor}; width: 30px; height: 30px;
            border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
            border: 2px solid #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.3);
            display: flex; align-items: center; justify-content: center; cursor: pointer;
          ">
            <div style="transform: rotate(45deg); color: #ffffff; font-size: 11px; font-weight: 800;">${loc.id}</div>
          </div>
        `,
        iconSize: [30, 30],
        iconAnchor: [15, 30],
        popupAnchor: [0, -30],
      });

      const marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);

      const popupEl = document.createElement('div');
      popupEl.className = 'p-1 text-slate-800 font-sans';
      popupEl.style.minWidth = '230px';
      popupEl.style.maxWidth = '290px';
      popupEl.innerHTML = `
        <div class="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
          <span class="px-2 py-0.5 rounded text-[10px] font-black tracking-wide" style="background-color: ${pinColor}20; color: ${pinColor};">
            #${loc.id} - ${escapeHtml(loc.category || 'Địa điểm')}
          </span>
        </div>
        <h4 class="font-bold text-sm text-slate-900 leading-snug mb-1.5">${escapeHtml(loc.name)}</h4>
        ${
          loc.building
            ? `<p class="text-xs text-slate-600 mb-1 flex items-center gap-1"><span><b>${escapeHtml(
                loc.building
              )}</b> ${loc.floor ? `(${escapeHtml(loc.floor)})` : ''}</span></p>`
            : ''
        }
        ${
          loc.description
            ? `<p class="text-xs text-slate-500 mb-2 leading-relaxed italic line-clamp-3">${escapeHtml(
                loc.description
              )}</p>`
            : ''
        }
        <div class="text-[11px] font-mono text-slate-500 bg-slate-50 px-2 py-1 rounded border border-slate-100 mb-3 flex items-center justify-between">
          <span>Tọa độ:</span>
          <b>${lat.toFixed(6)}, ${lng.toFixed(6)}</b>
        </div>
        <div class="flex items-center gap-1.5 pt-1">
          <button type="button" data-action="move" class="py-1.5 px-2 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer">
            Đổi vị trí
          </button>
          <button type="button" data-action="edit" class="flex-1 py-1.5 px-2 bg-brand-800 hover:bg-brand-900 text-white rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer">
            Sửa
          </button>
          <button type="button" data-action="delete" class="py-1.5 px-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-bold transition cursor-pointer">
            Xóa
          </button>
        </div>
      `;

      popupEl.querySelector('[data-action="move"]')?.addEventListener('click', () => {
        marker.closePopup();
        latestRef.current.onStartQuickMoveLocation?.(loc);
      });
      popupEl.querySelector('[data-action="edit"]')?.addEventListener('click', () => {
        marker.closePopup();
        latestRef.current.onOpenEditLocation?.(loc);
      });
      popupEl.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
        marker.closePopup();
        latestRef.current.onDeleteLocation?.(loc);
      });

      marker.bindPopup(popupEl);
      marker.locationId = loc.id;
      locationMarkersRef.current.push(marker);
    });

    if (bounds.length > 0 && categoryFilter !== 'Tất cả') {
      try {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 18 });
      } catch {}
    }
  }, [filteredLocations, categoryFilter]);

  // 6. Render Picker Marker khi chọn tọa độ
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!isPickingMode || !pickedCoords) {
      if (pickerMarkerRef.current) {
        map.removeLayer(pickerMarkerRef.current);
        pickerMarkerRef.current = null;
      }
      return;
    }

    const latNum = parseFloat(pickedCoords.lat);
    const lngNum = parseFloat(pickedCoords.lng);
    if (isNaN(latNum) || isNaN(lngNum)) return;

    if (!pickerMarkerRef.current) {
      const pickerIcon = L.divIcon({
        className: 'picker-pin',
        html: `
          <div style="
            background-color: #EF4444; width: 36px; height: 36px;
            border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
            border: 3px solid #ffffff; box-shadow: 0 0 15px rgba(239,68,68,0.9);
            display: flex; align-items: center; justify-content: center; cursor: grab;
          ">
            <div style="transform: rotate(45deg); display: flex; align-items: center; justify-content: center;">
              <svg viewBox="0 0 24 24" style="width: 15px; height: 15px; stroke: #ffffff; fill: #ffffff;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3" fill="#EF4444"/></svg>
            </div>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
      });

      const marker = L.marker([latNum, lngNum], { icon: pickerIcon, draggable: true }).addTo(map);
      const handleMove = (ev) => {
        const pos = ev.target.getLatLng();
        latestRef.current.onPickedCoordsChange?.({
          lat: pos.lat.toFixed(8),
          lng: pos.lng.toFixed(8),
        });
      };
      marker.on('drag', handleMove);
      marker.on('dragend', handleMove);
      pickerMarkerRef.current = marker;
    } else {
      pickerMarkerRef.current.setLatLng([latNum, lngNum]);
    }
  }, [isPickingMode, pickedCoords]);

  // 7. Render Các tuyến đường đã lưu (khi đang ở chế độ vẽ)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (isDrawingPathMode && focusedPathLayersRef.current.length > 0) {
      focusedPathLayersRef.current.forEach((l) => map.removeLayer(l));
      focusedPathLayersRef.current = [];
    }

    pathLayersRef.current.forEach((l) => map.removeLayer(l));
    pathLayersRef.current = [];

    if (!isDrawingPathMode) return;

    paths.forEach((p) => {
      const branches = getPathBranches(p.coordinates);
      if (!branches.length) return;

      let color = '#10B981';
      let weight = 4;
      let dashArray = '6, 8';
      let opacity = 0.95;

      if (p.path_type === 'main_road') {
        color = '#3B82F6';
        weight = 5;
        dashArray = null;
        opacity = 0.9;
      } else if (p.path_type === 'secondary_road') {
        color = '#8B5CF6';
        weight = 4;
        dashArray = null;
        opacity = 0.85;
      }

      const dist = calculatePathDistance(p.coordinates);
      const totalPoints = branches.reduce((acc, b) => acc + b.length, 0);
      const typeText =
        p.path_type === 'walkway'
          ? 'Lối đi bộ'
          : p.path_type === 'main_road'
          ? 'Trục chính'
          : 'Đường nội bộ';

      branches.forEach((branch) => {
        const polyline = L.polyline(branch, { color, weight, dashArray, opacity }).addTo(map);
        polyline.pathId = p.id;

        const popupEl = document.createElement('div');
        popupEl.className = 'p-1 font-sans text-slate-800';
        popupEl.style.minWidth = '200px';
        popupEl.innerHTML = `
          <div class="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-100">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold" style="background-color: ${color}20; color: ${color};">${typeText}</span>
            <span class="text-[11px] font-semibold text-slate-400">#${p.id}</span>
          </div>
          <h5 class="text-xs font-bold text-slate-900 mb-1">${escapeHtml(p.name)}</h5>
          <div class="text-[11px] text-slate-500 mb-2">
            ${branches.length > 1 ? `<b>${branches.length}</b> nhánh • ` : ''}<b>${totalPoints}</b> mốc • Dài: <b class="text-emerald-700">${dist}m</b>
          </div>
          <div class="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <button type="button" data-action="edit-path" class="text-xs text-brand-800 hover:text-brand-900 font-bold hover:underline cursor-pointer">Sửa tuyến này</button>
            <button type="button" data-action="del-path" class="text-xs text-red-600 hover:text-red-700 font-bold hover:underline cursor-pointer">Xóa</button>
          </div>
        `;
        popupEl.querySelector('[data-action="edit-path"]')?.addEventListener('click', () => {
          polyline.closePopup();
          latestRef.current.onEditSavedPath?.(p.id, 0);
        });
        popupEl.querySelector('[data-action="del-path"]')?.addEventListener('click', () => {
          polyline.closePopup();
          latestRef.current.onDeleteSavedPath?.(p.id, p.name);
        });

        polyline.bindPopup(popupEl);
        pathLayersRef.current.push(polyline);
      });
    });
  }, [paths, isDrawingPathMode]);

  // 8. Render Các nhánh đang vẽ trực tiếp trên bản đồ
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    drawingPolylinesRef.current.forEach((p) => p && map.removeLayer(p));
    drawingPolylinesRef.current = [];
    drawingMarkersRef.current.forEach((m) => m && map.removeLayer(m));
    drawingMarkersRef.current = [];

    if (!isDrawingPathMode) return;

    drawingBranches.forEach((branch, bIdx) => {
      if (!branch || branch.length === 0) return;
      const isCurrent = bIdx === currentBranchIndex;
      const color = BRANCH_COLORS[bIdx % BRANCH_COLORS.length];

      if (branch.length >= 2) {
        const poly = L.polyline(branch, {
          color,
          weight: isCurrent ? 7 : 3.5,
          opacity: isCurrent ? 1.0 : 0.45,
          dashArray: isCurrent ? null : '6, 8',
        }).addTo(map);

        if (isCurrent && poly.bringToFront) poly.bringToFront();

        poly.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          latestRef.current.onSwitchDrawingBranch?.(bIdx);

          const dist = calculateBranchDistance(branch);
          const popupEl = document.createElement('div');
          popupEl.className = 'p-1.5 font-sans text-xs min-w-[190px]';
          popupEl.innerHTML = `
            <div class="flex items-center gap-1.5 font-bold text-slate-900 mb-1.5">
              <span class="w-3 h-3 rounded-full inline-block shrink-0 shadow-sm" style="background:${color}"></span>
              <span class="text-sm">Nhánh ${bIdx + 1}</span>
              <span class="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded font-bold ml-auto">Đang chọn</span>
            </div>
            <p class="text-slate-500 text-[11px] mb-2.5">
              Gồm <b>${branch.length}</b> mốc • Dài: <b class="text-slate-800">${dist}m</b>
            </p>
            <button type="button" data-action="del-branch" class="w-full px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer">
              Xóa Nhánh ${bIdx + 1}
            </button>
          `;
          popupEl.querySelector('[data-action="del-branch"]')?.addEventListener('click', () => {
            map.closePopup();
            latestRef.current.onConfirmDeleteDrawingBranch?.(bIdx);
          });

          L.popup({ offset: [0, -10] }).setLatLng(e.latlng).setContent(popupEl).openOn(map);
        });

        drawingPolylinesRef.current.push(poly);
      }

      branch.forEach((pt) => {
        const marker = L.circleMarker(pt, {
          radius: isCurrent ? 7 : 4.5,
          fillColor: color,
          color: isCurrent ? '#FFFFFF' : '#E2E8F0',
          weight: isCurrent ? 2.5 : 1.5,
          fillOpacity: isCurrent ? 1.0 : 0.5,
        }).addTo(map);

        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          const cur = latestRef.current;
          const activeBranch = cur.drawingBranches[cur.currentBranchIndex];
          if (activeBranch && activeBranch.length === 0) {
            cur.onAddPointToDrawing?.([pt[0], pt[1]]);
          } else {
            cur.onSwitchDrawingBranch?.(bIdx);
          }
        });

        drawingMarkersRef.current.push(marker);
      });
    });
  }, [isDrawingPathMode, drawingBranches, currentBranchIndex]);

  const totalDrawingPoints = drawingBranches.reduce((sum, b) => sum + (b?.length || 0), 0);

  const handleSavePickedClick = async () => {
    setSavingPicked(true);
    try {
      await onConfirmSavePickedCoords();
    } finally {
      setSavingPicked(false);
    }
  };

  return (
    <div
      ref={cardRef}
      id="adminCampusMapCard"
      className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between space-y-3"
    >
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-3 h-3 rounded-full bg-emerald-500 inline-block shadow-sm shadow-emerald-500/50" />
          <div>
            <h4 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <span>Bản Đồ Địa Điểm Khuôn Viên</span>
              <span
                id="campusPathsCountBadge"
                className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold"
              >
                {paths.length} đường đi
              </span>
            </h4>
            <p className="text-[11px] text-slate-400">
              ĐH Tây Nguyên • Quản lý mốc vị trí, tòa nhà &amp; lối đi bộ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onOpenCreateLocation}
            className="px-2.5 py-1.5 bg-brand-800 hover:bg-brand-900 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition shadow-sm cursor-pointer"
            title="Thêm địa điểm mới"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm điểm</span>
          </button>

          <button
            type="button"
            id="btnToggleDrawPath"
            onClick={onToggleDrawPathMode}
            className={`px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition shadow-sm cursor-pointer ${
              isDrawingPathMode ? 'ring-2 ring-emerald-400 bg-emerald-700' : ''
            }`}
            title="Tự vẽ đường đi trên khuôn viên"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Vẽ đường</span>
          </button>

          <button
            type="button"
            id="btnManagePaths"
            onClick={onOpenManagePaths}
            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer"
            title="Quản lý mạng lưới đường đi"
          >
            <Footprints className="w-3.5 h-3.5 text-emerald-600" />
          </button>

          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/60 text-xs">
            <button
              type="button"
              id="btnMapRoadmap"
              onClick={() => setMapType('roadmap')}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                mapType === 'roadmap'
                  ? 'bg-brand-800 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200/60'
              }`}
            >
              2D
            </button>
            <button
              type="button"
              id="btnMapSatellite"
              onClick={() => setMapType('satellite')}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                mapType === 'satellite'
                  ? 'bg-brand-800 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200/60'
              }`}
            >
              Vệ tinh
            </button>
          </div>

          <button
            type="button"
            onClick={() => mapRef.current?.flyTo(TNU_CAMPUS_CENTER, 17, { duration: 1 })}
            title="Đưa khung nhìn về toàn khuôn viên"
            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Map Container */}
      <div
        className="relative w-full rounded-2xl overflow-hidden border border-slate-200 shadow-inner h-[380px] sm:h-[420px] lg:h-[450px] xl:h-[480px]"
        style={{ zIndex: 10 }}
      >
        {/* Floating Path Drawing Banner */}
        {isDrawingPathMode && (
          <div
            id="pathDrawingBanner"
            className="absolute top-3 left-3 right-3 z-[1000] bg-slate-900/95 backdrop-blur-md text-white p-3.5 rounded-2xl shadow-2xl border border-emerald-500/40 flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-emerald-600/50">
                <Footprints className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Chế độ Vẽ Mạng Lưới Đường Đi</span>
                </p>
                <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-300 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <span>Đang chọn:</span>
                    <select
                      id="pathDrawingBranchSelect"
                      value={currentBranchIndex}
                      onChange={(e) => onSwitchDrawingBranch(parseInt(e.target.value, 10))}
                      className="bg-slate-800 text-amber-300 text-[11px] font-bold rounded-lg px-2 py-0.5 border border-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-400 cursor-pointer"
                    >
                      {drawingBranches.map((b, idx) => {
                        const count = (b || []).length;
                        const bDist = calculateBranchDistance(b);
                        return (
                          <option key={idx} value={idx}>
                            Nhánh {idx + 1} ({count} mốc{bDist > 0 ? `, ${bDist}m` : ''})
                          </option>
                        );
                      })}
                    </select>
                  </span>
                  <span>•</span>
                  <span>
                    Tổng:{' '}
                    <span className="font-bold text-emerald-300">
                      {Math.max(1, drawingBranches.length)}
                    </span>{' '}
                    nhánh, <span className="font-bold text-emerald-300">{totalDrawingPoints}</span>{' '}
                    mốc
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
              <button
                type="button"
                onClick={onStartNewBranch}
                title="Bắt đầu vẽ nhánh rẽ mới"
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>+ Nhánh mới</span>
              </button>

              <button
                type="button"
                onClick={() => onConfirmDeleteDrawingBranch(currentBranchIndex)}
                title="Xóa nhánh đang chọn"
                className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 border border-rose-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-300" />
              </button>

              <button
                type="button"
                onClick={onUndoLastPathPoint}
                title="Hoàn tác 1 mốc"
                className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <Undo className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenSavePathModal}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1 transition cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Lưu đường</span>
              </button>

              <button
                type="button"
                onClick={onCancelDrawPathMode}
                className="px-2.5 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-200 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {/* Floating Coordinate Picker Banner */}
        {isPickingMode && (
          <div
            id="mapPickingBanner"
            className="absolute top-3 left-3 right-3 z-[1000] bg-slate-900/95 backdrop-blur-md text-white p-3.5 rounded-2xl shadow-2xl border border-white/20 flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-red-500/50">
                <Crosshair className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>
                    Đang chọn tọa độ cho: <b>{pickingTargetName}</b>
                  </span>
                </p>
                <p className="text-[11px] font-mono text-emerald-300 mt-0.5">
                  Tọa độ: {pickedCoords?.lat || '12.65090000'},{' '}
                  {pickedCoords?.lng || '108.02410000'} (Nhấp vào bản đồ hoặc kéo chốt ghim đỏ)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                id="btnSavePickedCoords"
                disabled={savingPicked}
                onClick={handleSavePickedClick}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition cursor-pointer"
              >
                {savingPicked ? (
                  <span>⟳ Đang lưu...</span>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{pickingTargetId ? 'Lưu vị trí này ngay' : 'Áp dụng & Điền tiếp'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onCancelPickingCoords}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-slate-200 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        <div ref={mapContainerRef} id="adminCampusMap" className="w-full h-full" />
      </div>

      {/* Legend Footer */}
      <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 pt-1 gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Hiệu bộ
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block" /> Giảng đường
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" /> Thí nghiệm
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Y tế
          </span>
        </div>
        <div className="text-slate-400 text-[10px]">567 Lê Duẩn, TP. Buôn Ma Thuột</div>
      </div>
    </div>
  );
});
