import { TileLayer } from 'react-leaflet';

/**
 * Shared Leaflet `<TileLayer>` providing a clean, keyless dark tactical basemap
 * powered by OpenStreetMap and CSS contrast/invert filters.
 */
export function MapTileLayer() {
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      className="dark-map-tiles"
      maxZoom={19}
    />
  );
}
