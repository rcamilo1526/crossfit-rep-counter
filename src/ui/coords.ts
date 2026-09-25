/**
 * Convert a click on an element showing the video with `object-fit: contain` into
 * normalized video coordinates (0–1), undoing the letterbox and the CSS mirror.
 * Returns null for clicks on the letterbox bars.
 */
export function clientToVideo(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  videoWidth: number,
  videoHeight: number,
  mirrored: boolean,
): { x: number; y: number } | null {
  const scale = Math.min(rect.width / videoWidth, rect.height / videoHeight);
  const shownW = videoWidth * scale;
  const shownH = videoHeight * scale;
  const offX = (rect.width - shownW) / 2;
  const offY = (rect.height - shownH) / 2;
  let x = (clientX - rect.left - offX) / shownW;
  const y = (clientY - rect.top - offY) / shownH;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  if (mirrored) x = 1 - x;
  return { x, y };
}
