/**
 * Normalize a pointer click (clientX, clientY) against an image's rendered DOMRect.
 * Returns normalized coordinates in [0, 1] independent of viewport size or zoom.
 */
export function normalizeClickCoordinates(clientX, clientY, rect) {
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const rawX = (clientX - rect.left) / rect.width;
  const rawY = (clientY - rect.top) / rect.height;

  const x = Math.min(1, Math.max(0, Number(rawX.toFixed(5))));
  const y = Math.min(1, Math.max(0, Number(rawY.toFixed(5))));
  return { x, y };
}

/**
 * Determine which side of the targeting reticle to anchor the character dropdown
 * so the menu stays comfortably inside the scene frame near edges.
 */
export function getDropdownPlacement(x, y) {
  return {
    horizontal: x > 0.66 ? 'left' : 'right',
    vertical: y > 0.64 ? 'above' : 'below',
  };
}
