const assert = require("assert");
const fs = require("fs");
const path = require("path");

const frontendRoot = path.resolve(__dirname, "../../frontend");
const mapScreen = fs.readFileSync(
  path.join(frontendRoot, "app/(main)/map/index.tsx"),
  "utf8"
);
const lazyLoader = fs.readFileSync(
  path.join(frontendRoot, "src/features/map/lazyLeaflet.ts"),
  "utf8"
);
const mapBarrel = fs.readFileSync(
  path.join(frontendRoot, "src/features/map/index.ts"),
  "utf8"
);
const leafletHtml = fs.readFileSync(
  path.join(frontendRoot, "src/features/map/leafletHtml.ts"),
  "utf8"
);

assert.match(mapScreen, /InteractionManager\.runAfterInteractions/);
assert.match(mapScreen, /setTimeout\([\s\S]*?,\s*120\)/);
assert.match(mapScreen, /mapHtmlSource\s*\?\s*\(/);
assert.doesNotMatch(mapScreen, /generateLeafletMapHtml/);
assert.match(lazyLoader, /import\("\.\/leafletHtml"\)/);
assert.doesNotMatch(mapBarrel, /leafletHtml|campusPaths/);
assert.match(leafletHtml, /case 'BATCH'/);
assert.match(leafletHtml, /renderCampusPathsNetwork\(campusPathsData\)/);

console.log("✅ Map startup: Leaflet lazy-load, skeleton gate và bridge batch được giữ.");
