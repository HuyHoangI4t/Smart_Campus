import type { CampusPath, LocationItem } from "./types";

type LeafletResources = {
  generateLeafletMapHtml: (
    locations: LocationItem[],
    boundary: [number, number][],
    center: [number, number],
    campusPaths: CampusPath[],
    gates: import("./types").CampusGate[]
  ) => string;
  constants: typeof import("./constants");
  campusPaths: typeof import("./campusPaths");
};

let resourcesPromise: Promise<LeafletResources> | null = null;

async function loadResources(): Promise<LeafletResources> {
  if (!resourcesPromise) {
    resourcesPromise = Promise.all([
      import("./leafletHtml"),
      import("./constants"),
      import("./campusPaths"),
    ]).then(([leaflet, constants, campusPaths]) => ({
      generateLeafletMapHtml: leaflet.generateLeafletMapHtml,
      constants,
      campusPaths,
    }));
  }
  return resourcesPromise;
}

export async function loadLeafletMapHtml(): Promise<string> {
  const { generateLeafletMapHtml, constants, campusPaths } = await loadResources();
  return generateLeafletMapHtml(
    constants.TAY_NGUYEN_CAMPUS_LOCATIONS,
    constants.TNU_OSM_WAY_241971731_BOUNDARY,
    [constants.TNU_CAMPUS_CENTER.lat, constants.TNU_CAMPUS_CENTER.lng],
    campusPaths.DEFAULT_CAMPUS_PATHS,
    constants.TNU_CAMPUS_GATES
  );
}

export async function prewarmLeafletMap(): Promise<void> {
  await loadLeafletMapHtml();
}
