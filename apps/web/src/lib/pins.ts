import type { BuildingType, SiteCategory } from "@intrades/shared";

/** One colour per kind of work. Pins, chips, list rows and the legend all use these. */
export const CATEGORY_COLOURS: Record<SiteCategory, string> = {
  building: "#2563eb", // new build: blue
  refurbishment: "#16a34a", // refurb and repairs: green
  roads: "#f97316", // roads and civils: orange
  "mechanical-electrical": "#7c3aed", // M&E: purple
  groundworks: "#92400e", // demolition and groundworks: brown
  cleaning: "#db2777", // cleaning: pink
  other: "#475569", // other: slate
};

/**
 * Building silhouettes on a 32 x 32 grid, base at y = 31.
 * `body` is filled with the category colour and outlined in white; `detail` (windows, doors, crosses) is cut out in white.
 */
export const BUILDING_SHAPES: Record<BuildingType, { body: string; detail: string }> = {
  house: {
    body: "M3 15.5 L16 4 L29 15.5 H26 V31 H6 V15.5 Z M21 6.5 H24.5 V12.5 L21 9.5 Z",
    detail: "M13.5 22 H18.5 V31 H13.5 Z M8.5 18 H12 V21.5 H8.5 Z M20 18 H23.5 V21.5 H20 Z",
  },
  flats: {
    body: "M9 2 H23 V31 H9 Z M3.5 13 H9 V31 H3.5 Z M23 9 H28.5 V31 H23 Z",
    detail:
      "M11.5 5 H14.5 V7.5 H11.5 Z M17.5 5 H20.5 V7.5 H17.5 Z M11.5 10 H14.5 V12.5 H11.5 Z M17.5 10 H20.5 V12.5 H17.5 Z " +
      "M11.5 15 H14.5 V17.5 H11.5 Z M17.5 15 H20.5 V17.5 H17.5 Z M11.5 20 H14.5 V22.5 H11.5 Z M17.5 20 H20.5 V22.5 H17.5 Z " +
      "M14 26 H18 V31 H14 Z M5 16 H7.5 V18.5 H5 Z M5 21.5 H7.5 V24 H5 Z M24.5 12 H27 V14.5 H24.5 Z M24.5 17.5 H27 V20 H24.5 Z M24.5 23 H27 V25.5 H24.5 Z",
  },
  school: {
    body: "M2 16 H30 V31 H2 Z M11 16 V9 L16 4 L21 9 V16 Z M15.4 1 H16.6 V4.5 H15.4 Z",
    detail:
      "M14 11 A2 2 0 1 0 18 11 A2 2 0 1 0 14 11 Z M14 24 H18 V31 H14 Z " +
      "M4.5 19.5 H7.5 V22.5 H4.5 Z M9 19.5 H12 V22.5 H9 Z M20 19.5 H23 V22.5 H20 Z M24.5 19.5 H27.5 V22.5 H24.5 Z",
  },
  hospital: {
    body: "M5 7 H27 V31 H5 Z M1.5 17 H5 V31 H1.5 Z M27 17 H30.5 V31 H27 Z",
    detail: "M14 9.5 H18 V13.5 H22 V17.5 H18 V21.5 H14 V17.5 H10 V13.5 H14 Z M13.5 25.5 H18.5 V31 H13.5 Z",
  },
  office: {
    // a building going up beside a tower crane
    body:
      "M3 14 H18 V31 H3 Z M22 6 H24.6 V31 H22 Z M9 3.6 H31 V6 H9 Z M27.5 6 H31 V9.5 H27.5 Z " +
      "M12.4 6 H13.6 V10.5 H12.4 Z M11.3 10.5 H14.7 V12.6 H11.3 Z",
    detail:
      "M5.5 17 H9 V19.5 H5.5 Z M12 17 H15.5 V19.5 H12 Z M5.5 21.5 H9 V24 H5.5 Z M12 21.5 H15.5 V24 H12 Z M5.5 26 H9 V28.5 H5.5 Z M12 26 H15.5 V28.5 H12 Z",
  },
  industrial: {
    body: "M2 31 V17 L9 12 V17 L16 12 V17 L22 12.5 V4 H27 V31 Z",
    detail: "M5 23 H12 V31 H5 Z M15.5 21.5 H19.5 V25 H15.5 Z M23 8 H26 V9.5 H23 Z",
  },
  heritage: {
    body:
      "M2 11 L16 3 L30 11 Z M3 11 H29 V14 H3 Z M2 28 H30 V31 H2 Z " +
      "M5 14 H8 V28 H5 Z M11.3 14 H14.3 V28 H11.3 Z M17.7 14 H20.7 V28 H17.7 Z M24 14 H27 V28 H24 Z",
    detail: "M14.3 8.2 A1.7 1.7 0 1 0 17.7 8.2 A1.7 1.7 0 1 0 14.3 8.2 Z",
  },
  leisure: {
    body: "M2 31 V18 Q16 4 30 18 V31 Z",
    detail: "M6 19.5 H26 V23 H6 Z M14 25.5 H18 V31 H14 Z M8 13.8 Q16 7.5 24 13.8 L23 15 Q16 9.5 9 15 Z",
  },
  bridge: {
    body: "M1 13 H31 V16.5 H1 Z M3 16.5 H29 V31 H24 A8 8 0 0 0 8 31 H3 Z M3 8 H5 V13 H3 Z M27 8 H29 V13 H27 Z M3 8 H29 V9.6 H3 Z",
    detail: "",
  },
  road: {
    // traffic cone
    body: "M13 4 H19 L25 28 H7 Z M4 27 H28 V31 H4 Z",
    detail: "M11.2 11.5 H20.8 L21.8 15.5 H10.2 Z M9.4 19 H22.6 L23.6 23 H8.4 Z",
  },
  water: {
    body: "M16 2.5 C16 2.5 5.5 14 5.5 20.5 A10.5 10.5 0 0 0 26.5 20.5 C26.5 14 16 2.5 16 2.5 Z",
    detail: "M9.5 20.5 Q12.75 18.3 16 20.5 T22.5 20.5 V23 Q19.25 20.8 16 23 T9.5 23 Z",
  },
  cleaning: {
    // mop and bucket
    body:
      "M3 17 H18 L16.5 31 H4.5 Z M2 15.5 H19 V18 H2 Z M3.5 15.5 Q10.5 7.5 17.5 15.5 H15.9 Q10.5 10 5.1 15.5 Z " +
      "M28 1.5 L30.2 2.3 L26.2 23.5 L24 23 Z M20.5 23 H29.5 L31 31 H19 Z",
    detail: "M5.2 21 H15.8 V22.6 H5.2 Z M22.4 26 H23.4 V31 H22.4 Z M24.8 26 H25.8 V31 H24.8 Z M27.2 26 H28.2 V31 H27.2 Z",
  },
};

/** The plinth and pointer under every building, so it reads as a pin anchored to one spot. */
export const PIN_BASE = "M1.5 30 H30.5 V33 H1.5 Z M12.5 32.5 L16 40 L19.5 32.5 Z";

/** Pin artwork extends from about (-1.5, 0) to (33.5, 41.5) once outlined. */
export const PIN_VIEWBOX = { x: -2.5, y: -1, w: 37, h: 44 };

export const pinImageId = (category: SiteCategory, type: BuildingType) => `pin-${category}-${type}`;

/** Renders one pin into ImageData for MapLibre. */
export function drawPin(colour: string, type: BuildingType, pixelRatio = 2) {
  const scale = 1.05; // map units per grid unit
  const w = Math.ceil(PIN_VIEWBOX.w * scale), h = Math.ceil(PIN_VIEWBOX.h * scale);
  const c = document.createElement("canvas");
  c.width = w * pixelRatio; c.height = h * pixelRatio;
  const ctx = c.getContext("2d")!;
  ctx.scale(pixelRatio * scale, pixelRatio * scale);
  ctx.translate(-PIN_VIEWBOX.x, -PIN_VIEWBOX.y);
  const shape = BUILDING_SHAPES[type];
  const body = new Path2D(`${shape.body} ${PIN_BASE}`);
  // white outline with a soft drop shadow, then the colour on top, so only the outer edge shows white
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(15,23,42,0.4)"; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1.5;
  ctx.lineWidth = 3; ctx.strokeStyle = "#ffffff"; ctx.stroke(body);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = colour; ctx.fill(body);
  if (shape.detail) { ctx.fillStyle = "#ffffff"; ctx.fill(new Path2D(shape.detail)); }
  return ctx.getImageData(0, 0, c.width, c.height);
}
