import { TileLayer } from 'react-leaflet';

export type BasemapStyle = 'dark' | 'satellite';

interface MapTileLayerProps {
  style: BasemapStyle;
}

/**
 * Shared Leaflet `<TileLayer>` supporting `DESIGN.md` dark-mode CartoDB basemap
 * and Esri World Imagery satellite mode.
 */
export function MapTileLayer({ style }: MapTileLayerProps) {
  if (style === 'satellite') {
    return (
      <TileLayer
        attribution="Tiles &copy; Esri"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      />
    );
  }

  return (
    <TileLayer
      attribution="&copy; OpenStreetMap &copy; CARTO"
      url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
    />
  );
}
