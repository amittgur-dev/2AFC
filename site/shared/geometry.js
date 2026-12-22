// Physical geometry. Every quantity is in millimetres unless named otherwise.
// Calibration: CSS pixels per mm = matched card outside width in CSS px / 85.60.
// Nothing here may use CSS mm units, devicePixelRatio or fit-to-container scaling.
export const CARD = {width: 85.60, height: 53.98}; // ISO/IEC 7810 ID-1
// One compact physical layout for every trial. A above, B left, C right.
export const STAGE = {width: 220, height: 120, positions: {A: [110, 30], B: [55, 77], C: [165, 77]}};
export const LABEL = {offsetAboveMm: 8, fontSizeMm: 4.2};
// CSS pixels reserved around the stage for the header, question and footer.
export const CHROME = {width: 32, height: 90};

export function pixelsPerMm(cardWidthPx) {
  if (!Number.isFinite(cardWidthPx) || cardWidthPx <= 0) throw new Error('Invalid card width');
  return cardWidthPx / CARD.width;
}
export function dimensions(asset, scale) {
  return {width: asset.widthMm * scale, height: asset.heightMm * scale};
}
// A study may use a different stage size (config.layout.stage); pass it as `stage`.
export function fits(scale, width, height, stage = STAGE) {
  return stage.width * scale <= width - CHROME.width && stage.height * scale <= height - CHROME.height;
}
export function requiredPixels(scale, stage = STAGE) {
  return {width: Math.ceil(stage.width * scale + CHROME.width), height: Math.ceil(stage.height * scale + CHROME.height)};
}
// Object centres, in mm, for one screen: {A, B, C} -> [x, y]. `objects` maps the
// labels to assets ({widthMm, heightMm, align?}); `layout` is the study's
// config.layout ({stage, positions, groundMm?, gapMm?, marginMm?}), merged with
// the shared defaults. Two rules apply on top of the fixed positions:
//  - an option (B or C) whose box would cross the stage's left or right edge
//    (keeping marginMm, default 2) makes the pair of options sit centred on the
//    stage with gapMm (default 40) between their inner edges;
//  - an asset with align 'bottom' (upright figures) stands with its bottom on
//    the ground line groundMm (default: 4 mm above the stage's bottom edge),
//    options only; the reference keeps its centre.
// Both leave every other screen exactly at the layout's positions.
export function placeObjects(objects, layout) {
  const stage = {...STAGE, ...(layout?.stage ?? {})}, positions = {...STAGE.positions, ...(layout?.positions ?? {})};
  const gap = layout?.gapMm ?? 40, margin = layout?.marginMm ?? 2, ground = layout?.groundMm ?? stage.height - 4;
  const place = Object.fromEntries(['A', 'B', 'C'].map(l => [l, [...positions[l]]]));
  const wB = objects.B.widthMm, wC = objects.C.widthMm;
  const crosses = (x, w) => x - w / 2 < margin || x + w / 2 > stage.width - margin;
  if (crosses(place.B[0], wB) || crosses(place.C[0], wC)) {
    const x0 = (stage.width - (wB + gap + wC)) / 2;
    place.B[0] = x0 + wB / 2; place.C[0] = x0 + wB + gap + wC / 2;
  }
  for (const l of ['B', 'C']) if (objects[l].align === 'bottom') place[l][1] = ground - objects[l].heightMm / 2;
  return place;
}
// Reported screen properties that invalidate a calibration when they change.
// A screen switch with identical reported properties cannot be detected this way.
export function changedScreen(before, after) {
  return ['dpr', 'screenWidth', 'screenHeight', 'visualScale'].some(k => Math.abs(before[k] - after[k]) > .001);
}
// Safari keeps devicePixelRatio constant under page zoom. There, zoom changes
// the viewport width (innerWidth) while the window width (outerWidth) and the
// full-screen state stay the same; a plain window resize changes both.
export function zoomSuspected(before, after) {
  if (!Number.isFinite(before.outerWidth) || !Number.isFinite(after.outerWidth) || !before.outerWidth) return false;
  if (before.fullscreen !== after.fullscreen) return false;
  return Math.abs(after.outerWidth - before.outerWidth) < 1 && Math.abs(after.innerWidth - before.innerWidth) > 1;
}
