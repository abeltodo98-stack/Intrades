import { WORK_GROUPS, type BuildingType, type SiteCategory, type WorkGroup } from "@intrades/shared";

/** One soft colour per kind of work. Pins, chips, list rows and the key all use these. */
export const GROUP_COLOURS: Record<WorkGroup, string> = {
  "new-build": "#3f5f8f", // slate blue
  refurb: "#4f8566", // sage green
  civils: "#b8873a", // ochre
  cleaning: "#94668a", // dusty mauve
  other: "#6b7280", // warm grey
};

export const CATEGORY_COLOURS = Object.fromEntries(
  WORK_GROUPS.flatMap((g) => g.categories.map((c) => [c, GROUP_COLOURS[g.id]])),
) as Record<SiteCategory, string>;

/**
 * Building silhouettes on a 32 x 32 grid, base at y = 31.
 * `body` is filled with the category colour and outlined in white; `detail` (windows, doors, crosses) is cut out in white.
 */
export const BUILDING_SHAPES: Record<BuildingType, { body: string; detail: string }> = {
  homes: {
    body: "M3 15.5 L16 4 L29 15.5 H26 V31 H6 V15.5 Z M21 6.5 H24.5 V12.5 L21 9.5 Z",
    detail: "M13.5 22 H18.5 V31 H13.5 Z M8.5 18 H12 V21.5 H8.5 Z M20 18 H23.5 V21.5 H20 Z",
  },
  commercial: {
    // a building going up beside a tower crane
    body:
      "M3 14 H18 V31 H3 Z M22 6 H24.6 V31 H22 Z M9 3.6 H31 V6 H9 Z M27.5 6 H31 V9.5 H27.5 Z " +
      "M12.4 6 H13.6 V10.5 H12.4 Z M11.3 10.5 H14.7 V12.6 H11.3 Z",
    detail:
      "M5.5 17 H9 V19.5 H5.5 Z M12 17 H15.5 V19.5 H12 Z M5.5 21.5 H9 V24 H5.5 Z M12 21.5 H15.5 V24 H12 Z M5.5 26 H9 V28.5 H5.5 Z M12 26 H15.5 V28.5 H12 Z",
  },
  public: {
    body:
      "M2 11 L16 3 L30 11 Z M3 11 H29 V14 H3 Z M2 28 H30 V31 H2 Z " +
      "M5 14 H8 V28 H5 Z M11.3 14 H14.3 V28 H11.3 Z M17.7 14 H20.7 V28 H17.7 Z M24 14 H27 V28 H24 Z",
    detail: "M14.3 8.2 A1.7 1.7 0 1 0 17.7 8.2 A1.7 1.7 0 1 0 14.3 8.2 Z",
  },
  civils: {
    // traffic cone
    body: "M13 4 H19 L25 28 H7 Z M4 27 H28 V31 H4 Z",
    detail: "M11.2 11.5 H20.8 L21.8 15.5 H10.2 Z M9.4 19 H22.6 L23.6 23 H8.4 Z",
  },
  water: {
    // outfall pipe pouring into a pool
    body:
      "M1.5 8 H17 V16 H1.5 Z M16 6 H20.5 V18 H16 Z M20.5 9.5 Q28.5 11 28 23 H24 Q24 15.5 20.5 14.5 Z M12 24.5 Q21 21 30.5 24.5 V31 H12 Z",
    detail: "M15 27 Q17.5 25.5 20 27 T25 27 T30 27 V28.6 Q27.5 27.1 25 28.6 T20 28.6 T15 28.6 Z M6 8 H7.4 V16 H6 Z M11 8 H12.4 V16 H11 Z",
  },
  leisure: {
    // stadium with floodlights
    body:
      "M2 31 V20.5 Q16 12 30 20.5 V31 Z M4 7 H5.8 V20 H4 Z M26.2 7 H28 V20 H26.2 Z M1.5 3 H8.3 V7.5 H1.5 Z M23.7 3 H30.5 V7.5 H23.7 Z",
    detail:
      "M5 22 Q16 15.5 27 22 V23.8 Q16 17.3 5 23.8 Z M6.5 26 H9.5 V31 H6.5 Z M14.5 26 H17.5 V31 H14.5 Z M22.5 26 H25.5 V31 H22.5 Z " +
      "M2.6 4.1 H4.3 V5.3 H2.6 Z M5.5 4.1 H7.2 V5.3 H5.5 Z M24.8 4.1 H26.5 V5.3 H24.8 Z M27.7 4.1 H29.4 V5.3 H27.7 Z",
  },
  bridge: {
    // suspension bridge: two towers, main cables, deck
    body:
      "M1 19.5 H31 V23 H1 Z M7.5 4 H11 V31 H7.5 Z M21 4 H24.5 V31 H21 Z " +
      "M11 6 Q16 17 21 6 V8.6 Q16 19.6 11 8.6 Z M1 15.5 Q4.5 10 7.5 6 V8.6 Q4.5 12.6 1 18 Z M31 15.5 Q27.5 10 24.5 6 V8.6 Q27.5 12.6 31 18 Z " +
      "M13.2 11 H14.3 V19.5 H13.2 Z M15.5 13.2 H16.5 V19.5 H15.5 Z M17.7 11 H18.8 V19.5 H17.7 Z M3.6 13 H4.6 V19.5 H3.6 Z M27.4 13 H28.4 V19.5 H27.4 Z",
    detail: "M8.4 12 H10.1 V15 H8.4 Z M21.9 12 H23.6 V15 H21.9 Z",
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

export const pinImageId = (category: SiteCategory, type: BuildingType, hiring = false) => `pin-${category}-${type}${hiring ? "-hiring" : ""}`;

/** Bright green "online" dot on the top-right of a pin for sites likely hiring now. */
export const HIRING_BADGE = { cx: 29.5, cy: 3.5, r: 4.4, colour: "#22c55e" };

/** Renders one pin into ImageData for MapLibre. */
export function drawPin(colour: string, type: BuildingType, hiring = false, pixelRatio = 2) {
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
  if (hiring) {
    const b = HIRING_BADGE;
    ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
    ctx.fillStyle = b.colour; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff"; ctx.stroke();
  }
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** A map key entry the user has picked: matching pins are enlarged and the map flies to them. */
export type Highlight = { kind: "group"; id: WorkGroup } | { kind: "shape"; id: BuildingType } | { kind: "hiring"; id: "hiring" } | null;
