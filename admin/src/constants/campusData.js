import L from 'leaflet';

/**
 * Hằng số địa lý khuôn viên Trường Đại học Tây Nguyên (đồng bộ 1:1 với frontend/src/features/map/constants.ts)
 */
export const TNU_CAMPUS_CENTER = [12.6509, 108.0241];

export const TNU_CAMPUS_GATES = [
  {
    id: 'front_gate',
    name: 'Cổng trước',
    gatePoint: [12.651536, 108.023856],
    insidePoint: [12.65144, 108.02395],
    outsidePoint: [12.65154752, 108.02385583],
  },
  {
    id: 'back_gate',
    name: 'Cổng sau',
    gatePoint: [12.64837195, 108.02804429],
    insidePoint: [12.6485, 108.02798],
    outsidePoint: [12.64837195, 108.02804429],
  },
  {
    id: 'hospital_gate',
    name: 'Cổng bệnh viện',
    gatePoint: [12.650645, 108.02299],
    insidePoint: [12.6505, 108.02308],
    outsidePoint: [12.650645, 108.02299],
  },
];

export const TNU_CAMPUS_BOUNDARY = [
  [12.64936184489708, 108.023709984411],
  [12.64939692098337, 108.0238593195032],
  [12.64922366673725, 108.0240207114143],
  [12.64914996044008, 108.0240744632604],
  [12.64910731131839, 108.024143411979],
  [12.64905641908621, 108.0243138201567],
  [12.64897030232368, 108.024311073955],
  [12.64846679989001, 108.0241911062746],
  [12.64835017475937, 108.0247583489782],
  [12.64825912642829, 108.0252039642648],
  [12.64879024169141, 108.0253483229021],
  [12.6487228183857, 108.0255963896767],
  [12.64881339164961, 108.025958958011],
  [12.6480975797379, 108.026419767791],
  [12.64746230619225, 108.0270818650112],
  [12.64783491871413, 108.0274820029304],
  [12.64817683713212, 108.0278523418964],
  [12.64834014924507, 108.0280072175512],
  [12.64837815224221, 108.0280034990301],
  [12.64843362651117, 108.0280736004634],
  [12.648424127415, 108.0281079564623],
  [12.64851185632938, 108.0282133043701],
  [12.64887356697684, 108.0285996439882],
  [12.64924557138193, 108.0290044662777],
  [12.64940948705378, 108.0291786420854],
  [12.64957989265152, 108.0293607651568],
  [12.6497233278739, 108.0295277768443],
  [12.64979058097085, 108.0295986717908],
  [12.6498738024417, 108.0296363735788],
  [12.65004690533162, 108.029681693164],
  [12.65012590824586, 108.0296826255635],
  [12.6502227605403, 108.029608578842],
  [12.65037273737863, 108.0294754334155],
  [12.65068472907029, 108.0291690340094],
  [12.65130925932491, 108.0285346899524],
  [12.65253281247356, 108.0273262157134],
  [12.65326595038413, 108.0266371644356],
  [12.65351972219521, 108.0263648962711],
  [12.6536705590384, 108.026217818969],
  [12.65381199629214, 108.0260589411716],
  [12.65367438187265, 108.025658267053],
  [12.65316607382772, 108.0252839823841],
  [12.65288132324158, 108.0250658838366],
  [12.65241666236353, 108.024653847315],
  [12.65209761057217, 108.024331765829],
  [12.65178083015148, 108.0239849309481],
  [12.65163902006585, 108.023884193641],
  [12.65155443502066, 108.0238907083279],
  [12.65150095363651, 108.0238432594696],
  [12.65152219056682, 108.0237942110838],
  [12.65095951369571, 108.023257667042],
  [12.65066664206127, 108.0229636143608],
  [12.6504510945065, 108.0227472291479],
  [12.65042001012422, 108.0227337420068],
  [12.65038955548521, 108.0227619676594],
  [12.65010276714285, 108.0230426974618],
  [12.64980850157077, 108.0233338952721],
  [12.64951862228554, 108.0236355295628],
  [12.64936184489708, 108.023709984411],
];

export const LOCATION_CATEGORIES = [
  'Tất cả',
  'Hành chính',
  'Giảng đường',
  'Phòng thí nghiệm',
  'Y tế',
  'Thư viện',
  'Ký túc xá',
  'Thể thao',
  'WC',
  'Dịch vụ',
  'Tiện ích',
  'Học tập',
  'Phòng máy',
  'Khác',
];

export const BRANCH_COLORS = [
  '#10B981',
  '#06B6D4',
  '#8B5CF6',
  '#F59E0B',
  '#EC4899',
  '#3B82F6',
];

export function getPathBranches(rawCoords) {
  if (!rawCoords) return [];
  let coords = rawCoords;
  if (typeof coords === 'string') {
    try {
      coords = JSON.parse(coords);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(coords) || coords.length === 0) return [];
  if (Array.isArray(coords[0]) && typeof coords[0][0] === 'number') {
    return [coords];
  }
  if (Array.isArray(coords[0]) && Array.isArray(coords[0][0])) {
    return coords.filter((b) => Array.isArray(b) && b.length >= 2);
  }
  return [];
}

export function calculateBranchDistance(coords) {
  if (!coords || coords.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const p1 = L.latLng(coords[i][0], coords[i][1]);
    const p2 = L.latLng(coords[i + 1][0], coords[i + 1][1]);
    total += p1.distanceTo(p2);
  }
  return Math.round(total);
}

export function calculatePathDistance(rawCoords) {
  const branches = getPathBranches(rawCoords);
  if (!branches.length) return 0;
  return Math.round(branches.reduce((acc, b) => acc + calculateBranchDistance(b), 0));
}

function segmentsIntersect(p1, p2, p3, p4) {
  function ccw(a, b, c) {
    return (c[0] - a[0]) * (b[1] - a[1]) > (c[1] - a[1]) * (b[0] - a[0]);
  }
  return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
}

export function checkCrossesWall(p1, p2) {
  if (!TNU_CAMPUS_BOUNDARY || TNU_CAMPUS_BOUNDARY.length < 3) return false;
  for (let i = 0, j = TNU_CAMPUS_BOUNDARY.length - 1; i < TNU_CAMPUS_BOUNDARY.length; j = i++) {
    const q1 = TNU_CAMPUS_BOUNDARY[j];
    const q2 = TNU_CAMPUS_BOUNDARY[i];
    if (segmentsIntersect(p1, p2, q1, q2)) {
      const isNearGate = TNU_CAMPUS_GATES.some((g) => {
        const d1 = L.latLng(p1).distanceTo(L.latLng(g.gatePoint));
        const d2 = L.latLng(p2).distanceTo(L.latLng(g.gatePoint));
        return d1 <= 30 || d2 <= 30;
      });
      if (!isNearGate) return true;
    }
  }
  return false;
}

export function isInsideCampus(lat, lng) {
  if (!TNU_CAMPUS_BOUNDARY || TNU_CAMPUS_BOUNDARY.length < 3) return true;
  const x = Number(lat);
  const y = Number(lng);
  if (isNaN(x) || isNaN(y)) return false;

  for (const g of TNU_CAMPUS_GATES) {
    if (g.gatePoint) {
      try {
        const d = L.latLng(x, y).distanceTo(L.latLng(g.gatePoint));
        if (d <= 30) return true;
      } catch {}
    }
  }

  let inside = false;
  for (let i = 0, j = TNU_CAMPUS_BOUNDARY.length - 1; i < TNU_CAMPUS_BOUNDARY.length; j = i++) {
    const xi = TNU_CAMPUS_BOUNDARY[i][0];
    const yi = TNU_CAMPUS_BOUNDARY[i][1];
    const xj = TNU_CAMPUS_BOUNDARY[j][0];
    const yj = TNU_CAMPUS_BOUNDARY[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function resolveAlertCoordinates(alert, locations = []) {
  if (!alert) return null;
  const lat =
    alert.latitude !== undefined && alert.latitude !== null
      ? Number(alert.latitude)
      : alert.vi_do !== undefined
      ? Number(alert.vi_do)
      : alert.lat !== undefined
      ? Number(alert.lat)
      : null;
  const lng =
    alert.longitude !== undefined && alert.longitude !== null
      ? Number(alert.longitude)
      : alert.kinh_do !== undefined
      ? Number(alert.kinh_do)
      : alert.lng !== undefined
      ? Number(alert.lng)
      : null;

  if (lat && lng && !isNaN(lat) && !isNaN(lng)) {
    return { lat, lng, source: 'gps', isInside: isInsideCampus(lat, lng) };
  }

  const locText = (alert.location || alert.location_name || alert.vi_tri || '').toLowerCase().trim();
  if (locText && Array.isArray(locations) && locations.length > 0) {
    const matched = locations.find((loc) => {
      const name = (loc.name || '').toLowerCase();
      const b = (loc.building || '').toLowerCase();
      return name.includes(locText) || locText.includes(name) || (b && (b.includes(locText) || locText.includes(b)));
    });
    if (matched && matched.lat && matched.lng) {
      return {
        lat: Number(matched.lat),
        lng: Number(matched.lng),
        source: 'location_name',
        locationName: matched.name,
        isInside: true,
      };
    }
  }

  return null;
}

export function findSnapCoordinate(latlng, drawingBranches = [], savedPaths = [], maxDistanceMeters = 14) {
  const clickLatLng = L.latLng(latlng);
  let bestPoint = null;
  let minDistance = maxDistanceMeters;

  drawingBranches.forEach((branch) => {
    (branch || []).forEach((pt) => {
      const d = clickLatLng.distanceTo(L.latLng(pt[0], pt[1]));
      if (d < minDistance) {
        minDistance = d;
        bestPoint = [pt[0], pt[1]];
      }
    });
  });

  savedPaths.forEach((p) => {
    const branches = getPathBranches(p.coordinates);
    branches.forEach((branch) => {
      branch.forEach((pt) => {
        const d = clickLatLng.distanceTo(L.latLng(pt[0], pt[1]));
        if (d < minDistance) {
          minDistance = d;
          bestPoint = [pt[0], pt[1]];
        }
      });
    });
  });

  TNU_CAMPUS_GATES.forEach((g) => {
    [g.gatePoint, g.insidePoint, g.outsidePoint].forEach((pt) => {
      const d = clickLatLng.distanceTo(L.latLng(pt[0], pt[1]));
      if (d < minDistance) {
        minDistance = d;
        bestPoint = [pt[0], pt[1]];
      }
    });
  });

  return bestPoint;
}
