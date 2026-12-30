import data from "../content/map.json";

export type Place = {
  label: string;
  lat: number;
  lon: number;
  kind?: string;
  pixel?: number[];
  world?: boolean;
  alternate?: Place;
};
export const places: Record<string, Place | { note: string }> = data;

const mercator = (degrees: number) =>
  (Math.asinh(Math.tan((degrees * Math.PI) / 180)) * 180) / Math.PI;

export function position(place: Place) {
  // Calibrated to the supplied 10,000 × 8,619 JPEG. A few printed city
  // symbols are offset from modern centres, so prefer their measured pixels.
  const [x, y] = place.pixel ?? [
    1207 + (place.lon - 46.292) * 482.5,
    1145 + (mercator(38.08) - mercator(place.lat)) * 482.5,
  ];
  if (!place.world && x >= 0 && x <= 10000 && y >= 0 && y <= 8619)
    return { x: x / 10000, y: y / 8619, world: false };
  return { x: (180 + place.lon) / 360, y: (90 - place.lat) / 180, world: true };
}
