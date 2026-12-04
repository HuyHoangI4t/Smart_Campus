import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminAPI from '../../services/api';
import { subscribeSocketEvent } from '../../services/socketService';
import { useToast } from '../../context/ToastContext';
import { isSosResolved } from '../../utils/formatters';

export function useLocationsAndSosData({
  isActive,
  initialSearchQuery,
  refreshSignal,
  onLocationsCountChange,
  onUnresolvedSosCountChange,
}) {
  const { showToast } = useToast();
  const [locations, setLocations] = useState([]);
  const [paths, setPaths] = useState([]);
  const [sosAlerts, setSosAlerts] = useState([]);
  const [locSearch, setLocSearch] = useState('');
  const [locCategory, setLocCategory] = useState('Tất cả');
  const [sosFilter, setSosFilter] = useState('all');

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
      const activeCount = list.filter((alert) => !isSosResolved(alert)).length;
      onUnresolvedSosCountChange?.(activeCount);
    } catch (err) {
      showToast('Không thể tải cảnh báo SOS: ' + err.message, 'error');
    }
  }, [onUnresolvedSosCountChange, showToast]);

  useEffect(() => {
    if (!isActive) return;
    loadLocations();
    loadCampusPaths();
    loadSosAlerts();
  }, [isActive, refreshSignal, loadLocations, loadCampusPaths, loadSosAlerts]);

  useEffect(() => {
    if (initialSearchQuery !== undefined && initialSearchQuery !== '') {
      setLocSearch(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  useEffect(() => {
    const unsubscribeNew = subscribeSocketEvent('new_sos', () => {
      if (AdminAPI.getToken()) loadSosAlerts();
    });
    const unsubscribeStatus = subscribeSocketEvent('sos_status_changed', () => {
      if (AdminAPI.getToken()) loadSosAlerts();
    });
    const unsubscribeDeleted = subscribeSocketEvent('sos_deleted', () => {
      if (AdminAPI.getToken()) loadSosAlerts();
    });

    return () => {
      unsubscribeNew();
      unsubscribeStatus();
      unsubscribeDeleted();
    };
  }, [loadSosAlerts]);

  const filteredLocations = useMemo(() => {
    const query = locSearch.toLowerCase().trim();
    return locations.filter((location) => {
      if (locCategory !== 'Tất cả') {
        if (locCategory === 'WC') {
          const category = (location.category || '').toLowerCase();
          const name = (location.name || '').toLowerCase();
          const description = (location.description || '').toLowerCase();
          if (category !== 'wc' && !name.includes('wc') && !description.includes('vệ sinh')) {
            return false;
          }
        } else if (location.category !== locCategory) {
          return false;
        }
      }

      if (query) {
        const searchableText = `${location.name || ''} ${location.building || ''} ${location.floor || ''} ${location.category || ''} ${location.description || ''}`.toLowerCase();
        if (!searchableText.includes(query)) return false;
      }
      return true;
    });
  }, [locations, locSearch, locCategory]);

  const displayedAlerts = useMemo(
    () =>
      sosAlerts.filter((alert) => {
        const resolved = isSosResolved(alert);
        if (sosFilter === 'active') return !resolved;
        if (sosFilter === 'resolved') return resolved;
        return true;
      }),
    [sosAlerts, sosFilter]
  );

  const activeSosCount = useMemo(
    () => sosAlerts.filter((alert) => !isSosResolved(alert)).length,
    [sosAlerts]
  );

  return {
    locations,
    paths,
    sosAlerts,
    locSearch,
    setLocSearch,
    locCategory,
    setLocCategory,
    sosFilter,
    setSosFilter,
    loadLocations,
    loadCampusPaths,
    loadSosAlerts,
    filteredLocations,
    displayedAlerts,
    activeSosCount,
  };
}
