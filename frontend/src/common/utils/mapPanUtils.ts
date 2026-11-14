/**
 * Computes horizontal and vertical pixel shift deltas `(dx, dy)` based on cursor
 * proximity to the edges of the map container.
 *
 * @param cursorX - Viewport X coordinate of the pointer (`e.clientX`).
 * @param cursorY - Viewport Y coordinate of the pointer (`e.clientY`).
 * @param containerRect - Bounding rectangle of the map DOM container.
 * @param edgeThreshold - Margin distance in pixels that triggers edge panning (default 60).
 * @param maxSpeed - Maximum pan speed in pixels per frame (default 14).
 * @returns `{ dx: number, dy: number }` with directional pan steps.
 *
 * @example
 * const { dx, dy } = calculateEdgePanDelta(e.clientX, e.clientY, container.getBoundingClientRect(), 60, 14);
 */
export function calculateEdgePanDelta(
  cursorX: number,
  cursorY: number,
  containerRect: DOMRect,
  edgeThreshold = 60,
  maxSpeed = 14,
): { dx: number; dy: number } {
  // If pointer is far outside container boundaries, stop panning
  if (
    cursorX < containerRect.left - 20 ||
    cursorX > containerRect.right + 20 ||
    cursorY < containerRect.top - 20 ||
    cursorY > containerRect.bottom + 20
  ) {
    return { dx: 0, dy: 0 };
  }

  let dx = 0;
  let dy = 0;

  const distLeft = cursorX - containerRect.left;
  const distRight = containerRect.right - cursorX;
  const distTop = cursorY - containerRect.top;
  const distBottom = containerRect.bottom - cursorY;

  // Horizontal edge proximity
  if (distLeft < edgeThreshold && distLeft >= -20) {
    const intensity = 1 - Math.max(0, distLeft) / edgeThreshold;
    dx = -Math.round(maxSpeed * intensity);
  } else if (distRight < edgeThreshold && distRight >= -20) {
    const intensity = 1 - Math.max(0, distRight) / edgeThreshold;
    dx = Math.round(maxSpeed * intensity);
  }

  // Vertical edge proximity
  if (distTop < edgeThreshold && distTop >= -20) {
    const intensity = 1 - Math.max(0, distTop) / edgeThreshold;
    dy = -Math.round(maxSpeed * intensity);
  } else if (distBottom < edgeThreshold && distBottom >= -20) {
    const intensity = 1 - Math.max(0, distBottom) / edgeThreshold;
    dy = Math.round(maxSpeed * intensity);
  }

  return { dx, dy };
}
