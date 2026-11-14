import { useEffect } from 'react';
import { useMap } from 'react-leaflet';

/**
 * Handles keyboard zoom shortcuts on the active Leaflet map:
 * - macOS: `Cmd +` / `Cmd -`
 * - Windows / Linux: `Ctrl +` / `Ctrl -`
 *
 * Intercepts default browser window scaling via `e.preventDefault()` while ensuring
 * standard typing in inputs or textareas is never obstructed.
 *
 * @example
 * <MapKeyboardZoomController />
 */
export function MapKeyboardZoomController() {
  const map = useMap();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not intercept if focus is inside an input, textarea, or content-editable field
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const isModifier = e.metaKey || e.ctrlKey;
      if (!isModifier) return;

      const isZoomIn =
        e.key === '=' ||
        e.key === '+' ||
        e.code === 'Equal' ||
        e.code === 'NumpadAdd';

      const isZoomOut =
        e.key === '-' ||
        e.key === '_' ||
        e.code === 'Minus' ||
        e.code === 'NumpadSubtract';

      if (isZoomIn) {
        e.preventDefault();
        map.zoomIn();
      } else if (isZoomOut) {
        e.preventDefault();
        map.zoomOut();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [map]);

  return null;
}
