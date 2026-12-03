import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import L from 'leaflet';
import { RefreshCw, Crosshair, PhoneCall } from 'lucide-react';
import {
  TNU_CAMPUS_CENTER,
  TNU_CAMPUS_BOUNDARY,
  resolveAlertCoordinates,
} from '../../constants/campusData';
import { escapeHtml, formatDateTime, isSosResolved } from '../../utils/formatters';
import { useToast } from '../../context/ToastContext';

export const SosMapCard = forwardRef(function SosMapCard(
  {
    alerts,
    locations,
    filter,
    onFilterChange,
    onRefreshAlerts,
    onConfirmResolve,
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
  const markersRef = useRef(new Map());

  const [mapType, setMapType] = useState('roadmap');

  const latestRef = useRef({});
  latestRef.current = {
    alerts,
    onFilterChange,
    onConfirmResolve,
    showToast,
  };

  useImperativeHandle(ref, () => ({
    invalidateSize() {
      if (mapRef.current) {
        setTimeout(() => mapRef.current?.invalidateSize(), 150);
      }
    },
    scrollIntoView() {
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    focusAlert(alertId) {
      const id = Number(alertId);
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        const map = mapRef.current;
        if (!map) return;
        map.invalidateSize();

        if (markersRef.current.has(id)) {
          const marker = markersRef.current.get(id);
          map.flyTo(marker.getLatLng(), 18, { animate: true, duration: 0.8 });
          setTimeout(() => marker.openPopup(), 900);
        } else {
          const found = latestRef.current.alerts.find((a) => Number(a.id) === id);
          if (found) {
            latestRef.current.onFilterChange?.('all');
            setTimeout(() => {
              const marker = markersRef.current.get(id);
              if (marker && mapRef.current) {
                mapRef.current.flyTo(marker.getLatLng(), 18, { animate: true, duration: 0.8 });
                setTimeout(() => marker.openPopup(), 900);
              }
            }, 300);
          } else {
            latestRef.current.showToast?.(
              'Không tìm thấy dữ liệu tọa độ của cảnh báo SOS này.',
              'warning'
            );
          }
        }
      }, 200);
    },
  }));

  // 1. Khởi tạo Leaflet Map cho SOS 24/7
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

    if (TNU_CAMPUS_BOUNDARY.length > 0) {
      L.polygon(TNU_CAMPUS_BOUNDARY, {
        color: '#EF4444',
        weight: 2,
        dashArray: '6, 6',
        fillColor: '#EF4444',
        fillOpacity: 0.04,
      }).addTo(map);
    }

    setTimeout(() => map.invalidateSize(), 250);

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // 2. Tile layer 2D / Vệ tinh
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

  // 3. Invalidate size khi chuyển tab / zoom
  useEffect(() => {
    if (isActive && mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 200);
    }
  }, [isActive, zoom]);

  // 4. Render các marker SOS
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const marker of markersRef.current.values()) {
      map.removeLayer(marker);
    }
    markersRef.current.clear();

    const filtered = alerts.filter((a) => {
      const resolved = isSosResolved(a);
      if (filter === 'active') return !resolved;
      if (filter === 'resolved') return resolved;
      return true;
    });

    const bounds = [];

    filtered.forEach((alert) => {
      const coords = resolveAlertCoordinates(alert, locations);
      if (!coords) return;

      const { lat, lng } = coords;
      const resolved = isSosResolved(alert);
      const mssv = alert.mssv || 'N/A';
      const hoTen = alert.ho_ten || 'Sinh viên';
      const locationName =
        alert.location || alert.location_name || coords.locationName || 'Trong khuôn viên trường';
      const phone = alert.so_dien_thoai || alert.phone || '';
      const lop = alert.lop || '';
      const message = alert.message || alert.incident_type || 'Yêu cầu cứu trợ khẩn cấp';
      const timeStr = formatDateTime(alert.created_at);

      bounds.push([lat, lng]);

      const icon = !resolved
        ? L.divIcon({
            className: 'sos-custom-leaflet-marker',
            html: `
              <div class="sos-beacon-wrapper" title="CẢNH BÁO SOS: ${escapeHtml(hoTen)} (${escapeHtml(mssv)})">
                <div class="sos-beacon-ring"></div>
                <div class="sos-beacon-ring delayed"></div>
                <div class="sos-beacon-core">
                  <svg style="width:14px;height:14px;stroke:#fff;fill:none;stroke-width:2.5;" viewBox="0 0 24 24">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                </div>
                <div class="sos-beacon-label">
                  <span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#fff;animation:sosBeaconFlash 0.8s infinite;"></span>
                  SOS: ${escapeHtml(mssv)}
                </div>
              </div>
            `,
            iconSize: [52, 52],
            iconAnchor: [26, 26],
            popupAnchor: [0, -30],
          })
        : L.divIcon({
            className: 'sos-resolved-marker',
            html: `
              <div style="
                display: flex; align-items: center; justify-content: center;
                width: 32px; height: 32px; background: #10B981;
                border: 2.5px solid #ffffff; border-radius: 50%;
                box-shadow: 0 2px 8px rgba(16,185,129,0.5);
              " title="Đã xử lý an toàn: ${escapeHtml(hoTen)} (${escapeHtml(mssv)})">
                <svg style="width: 16px; height: 16px; stroke: #ffffff; fill: none; stroke-width: 2.5;" viewBox="0 0 24 24">
                  <path d="M20 6L9 17l-5-5"/>
                </svg>
              </div>
            `,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
            popupAnchor: [0, -20],
          });

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: resolved ? 100 : 9999,
      }).addTo(map);

      const popupEl = document.createElement('div');
      popupEl.className = 'p-2 text-slate-800 font-sans';
      popupEl.style.minWidth = '260px';
      popupEl.style.maxWidth = '320px';
      popupEl.innerHTML = `
        <div class="flex items-center gap-2 pb-2 mb-2 border-b ${
          resolved ? 'border-emerald-100' : 'border-red-100'
        }">
          <span class="w-2.5 h-2.5 rounded-full ${
            resolved ? 'bg-emerald-500' : 'bg-red-600 animate-ping'
          }"></span>
          <span class="font-extrabold text-xs sm:text-sm ${
            resolved ? 'text-emerald-700' : 'text-red-600'
          }">
            ${resolved ? '✅ ĐÃ XỬ LÝ AN TOÀN' : '🚨 CẢNH BÁO SOS KHẨN CẤP'}
          </span>
        </div>
        <div class="space-y-1.5 text-xs mb-3">
          <p class="font-bold text-sm text-slate-900">${escapeHtml(hoTen)} <span class="font-mono text-brand-700 text-xs font-semibold">(${escapeHtml(mssv)})</span></p>
          ${lop ? `<p class="text-slate-500 text-[11px]">Lớp: <b>${escapeHtml(lop)}</b></p>` : ''}
          <div class="${
            resolved
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          } p-2 rounded-lg border">
            <p class="font-bold mb-0.5 text-[11px]">${escapeHtml(locationName)}</p>
            ${
              message
                ? `<p class="italic text-[11px] ${
                    resolved ? 'text-emerald-700' : 'text-red-700'
                  } mt-1">"${escapeHtml(message)}"</p>`
                : ''
            }
          </div>
          <p class="text-[10px] text-slate-400">Thời gian: <b>${escapeHtml(timeStr)}</b></p>
          <p class="text-[10px] text-slate-400">Tọa độ: <span class="font-mono font-bold text-slate-600">${lat.toFixed(6)}, ${lng.toFixed(6)}</span></p>
        </div>
        <div class="flex items-center gap-2 pt-1 border-t border-slate-100">
          ${
            phone
              ? `<a href="tel:${escapeHtml(phone)}" class="flex-1 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold text-center flex items-center justify-center gap-1 shadow-sm transition">Gọi</a>`
              : ''
          }
          ${
            !resolved
              ? `<button type="button" data-action="resolve-sos" class="flex-1 py-1.5 px-2 bg-brand-800 hover:bg-brand-900 text-white rounded-lg text-xs font-bold text-center flex items-center justify-center gap-1 shadow-sm transition cursor-pointer">Xử lý</button>`
              : ''
          }
        </div>
      `;

      popupEl.querySelector('[data-action="resolve-sos"]')?.addEventListener('click', () => {
        marker.closePopup();
        latestRef.current.onConfirmResolve?.(alert.id);
      });

      marker.bindPopup(popupEl);
      markersRef.current.set(Number(alert.id), marker);
    });

    if (bounds.length > 0 && filter === 'active') {
      try {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 18 });
      } catch {}
    }
  }, [alerts, locations, filter]);

  const activeCount = alerts.filter((a) => !isSosResolved(a)).length;

  return (
    <div
      ref={cardRef}
      id="sosCampusMapCard"
      className="bg-white p-4 sm:p-5 rounded-2xl border border-red-200/80 shadow-sm flex flex-col justify-between space-y-3"
    >
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-red-100">
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center justify-center">
            <span className="w-3 h-3 rounded-full bg-red-600 inline-block" />
            <span className="w-3 h-3 rounded-full bg-red-500 animate-ping absolute inset-0" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-red-950 flex items-center gap-2">
              <span>Bản Đồ Cứu Hộ 24/7</span>
              <span
                id="sosCountLabel"
                className="text-[11px] font-bold text-red-700 bg-red-50 px-2.5 py-0.5 rounded-full border border-red-200"
              >
                Tổng: {alerts.length} • {activeCount} cần cứu
              </span>
            </h4>
            <p className="text-[11px] text-red-600/80">
              Tọa độ GPS sinh viên gặp nạn • Radar tiếp nhận khẩn cấp
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex rounded-xl border border-red-200/80 p-0.5 bg-red-50/50 text-xs">
            <button
              type="button"
              id="sosFilterActiveBtn"
              onClick={() => onFilterChange('active')}
              className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer ${
                filter === 'active'
                  ? 'font-bold bg-white text-red-600 shadow-xs'
                  : 'font-medium text-slate-600 hover:text-slate-900'
              }`}
            >
              Cần cứu hộ
            </button>
            <button
              type="button"
              id="sosFilterAllBtn"
              onClick={() => onFilterChange('all')}
              className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer ${
                filter === 'all'
                  ? 'font-bold bg-white text-slate-900 shadow-xs'
                  : 'font-medium text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              id="sosFilterResolvedBtn"
              onClick={() => onFilterChange('resolved')}
              className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer ${
                filter === 'resolved'
                  ? 'font-bold bg-white text-emerald-700 shadow-xs'
                  : 'font-medium text-slate-600 hover:text-slate-900'
              }`}
            >
              Đã xử lý
            </button>
          </div>

          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/60 text-xs">
            <button
              type="button"
              id="btnSosMapRoadmap"
              onClick={() => setMapType('roadmap')}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                mapType === 'roadmap'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200/60'
              }`}
            >
              2D
            </button>
            <button
              type="button"
              id="btnSosMapSatellite"
              onClick={() => setMapType('satellite')}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                mapType === 'satellite'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200/60'
              }`}
            >
              Vệ tinh
            </button>
          </div>

          <button
            type="button"
            onClick={onRefreshAlerts}
            className="p-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer"
            title="Làm mới cảnh báo SOS"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              mapRef.current?.flyTo(TNU_CAMPUS_CENTER, 17, { animate: true, duration: 0.8 })
            }
            title="Đưa khung nhìn SOS về toàn trường"
            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Leaflet Map */}
      <div
        className="relative w-full rounded-2xl overflow-hidden border border-red-200 shadow-inner h-[380px] sm:h-[420px] lg:h-[450px] xl:h-[480px]"
        style={{ zIndex: 10 }}
      >
        <div ref={mapContainerRef} id="sosCampusMap" className="w-full h-full" />
      </div>

      {/* Legend Footer */}
      <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 pt-1 gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping inline-block" />
            <b className="text-red-600 font-extrabold">🚨 Beacon Chớp Đỏ Cần Cứu</b>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            <b className="text-emerald-700 font-bold">Đã xử lý an toàn</b>
          </span>
        </div>
        <div className="text-red-700 text-[10px] font-semibold flex items-center gap-1">
          <PhoneCall className="w-3 h-3 text-red-600 inline" />
          Tổng đài khẩn cấp hoạt động 24/7
        </div>
      </div>
    </div>
  );
});
