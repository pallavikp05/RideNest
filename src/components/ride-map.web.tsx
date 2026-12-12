import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { RoutePoint } from '@/server/osm-maps';

export type DriverMapMarker = {
  id: string;
  label: string;
  lat: number;
  lng: number;
  vehicleType?: string;
};

export type ClusterMapZone = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  demandLabel?: string;
};

type RideMapProps = {
  pickupLat?: number;
  pickupLng?: number;
  pickupLabel?: string;
  dropLat?: number;
  dropLng?: number;
  dropLabel?: string;
  liveLat?: number;
  liveLng?: number;
  driverMarkers?: DriverMapMarker[];
  clusterZones?: ClusterMapZone[];
  routeCoordinates?: RoutePoint[];
  distanceKm?: number;
  durationMin?: number;
  routeSource?: 'osm_osrm' | 'haversine_estimate';
  clusterName?: string;
  pickTarget?: 'pickup' | 'drop' | null;
  movingDriverLat?: number;
  movingDriverLng?: number;
  movingDriverLabel?: string;
  onMapPick?: (lat: number, lng: number) => void;
};

type LeafletLayer = {
  addTo: (map: LeafletMap) => LeafletLayer;
  remove: () => void;
  bindPopup: (html: string) => LeafletLayer;
};

type LeafletPolyline = {
  addTo: (map: LeafletMap) => LeafletPolyline;
  remove: () => void;
  getBounds: () => unknown;
};

type LeafletMap = {
  setView: (center: [number, number], zoom: number) => LeafletMap;
  fitBounds: (bounds: unknown, opts?: Record<string, unknown>) => void;
  on: (event: string, handler: (ev: { latlng: { lat: number; lng: number } }) => void) => void;
  off: (event: string, handler: (ev: { latlng: { lat: number; lng: number } }) => void) => void;
  remove: () => void;
};

type LeafletNamespace = {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => LeafletMap;
  tileLayer: (url: string, opts?: Record<string, unknown>) => LeafletLayer;
  marker: (latlng: [number, number], opts?: Record<string, unknown>) => LeafletLayer;
  circle: (latlng: [number, number], opts?: Record<string, unknown>) => LeafletLayer;
  divIcon: (opts: Record<string, unknown>) => unknown;
  polyline: (latlngs: [number, number][], opts?: Record<string, unknown>) => LeafletPolyline;
  latLngBounds: (latlngs: [number, number][]) => unknown;
};

let leafletPromise: Promise<LeafletNamespace> | null = null;

function ensureLeafletCss() {
  if (document.querySelector('link[data-ridenest-leaflet-css="1"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  link.dataset.ridenestLeafletCss = '1';
  document.head.appendChild(link);
}

function loadLeaflet(): Promise<LeafletNamespace> {
  const win = window as typeof window & { L?: LeafletNamespace };
  if (win.L) return Promise.resolve(win.L);
  if (leafletPromise) return leafletPromise;

  ensureLeafletCss();

  leafletPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-ridenest-leaflet="1"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (win.L) resolve(win.L);
        else reject(new Error('OpenStreetMap renderer failed to initialize.'));
      });
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load OpenStreetMap Leaflet script.'))
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.defer = true;
    script.dataset.ridenestLeaflet = '1';
    script.onload = () => {
      if (win.L) resolve(win.L);
      else reject(new Error('OpenStreetMap renderer failed to initialize.'));
    };
    script.onerror = () =>
      reject(new Error('Offline or CDN blocked — showing coordinate summary.'));
    document.head.appendChild(script);
  });

  return leafletPromise;
}

function createPinIcon(L: LeafletNamespace, text: string, bg: string, border = '#FFFFFF') {
  return L.divIcon({
    className: 'ridenest-osm-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;min-width:28px;height:28px;padding:0 7px;border-radius:9999px;background:${bg};color:#fff;font-weight:800;font-size:11px;border:2px solid ${border};box-shadow:0 2px 6px rgba(15,23,42,0.35);white-space:nowrap;">${text}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function RideMap({
  pickupLat,
  pickupLng,
  pickupLabel,
  dropLat,
  dropLng,
  dropLabel,
  liveLat,
  liveLng,
  driverMarkers = [],
  clusterZones = [],
  routeCoordinates = [],
  distanceKm,
  durationMin,
  routeSource,
  clusterName,
  pickTarget,
  movingDriverLat,
  movingDriverLng,
  movingDriverLabel,
  onMapPick,
}: RideMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layersRef = useRef<{ remove: () => void }[]>([]);
  const movingLayerRef = useRef<{ remove: () => void } | null>(null);
  const onMapPickRef = useRef(onMapPick);

  useEffect(() => {
    onMapPickRef.current = onMapPick;
  }, [onMapPick]);

  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let clickHandler: ((ev: { latlng: { lat: number; lng: number } }) => void) | null = null;

    loadLeaflet()
      .then((L) => {
        if (!active || !containerRef.current) return;

        if (!mapRef.current) {
          const initialLat = pickupLat ?? liveLat ?? dropLat ?? 12.9716;
          const initialLng = pickupLng ?? liveLng ?? dropLng ?? 77.5946;
          const map = L.map(containerRef.current, {
            zoomControl: true,
            attributionControl: true,
          }).setView([initialLat, initialLng], 13);

          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors',
          }).addTo(map);

          mapRef.current = map;
        }

        const map = mapRef.current;
        for (const layer of layersRef.current) {
          layer.remove();
        }
        layersRef.current = [];

        clickHandler = (ev) => {
          onMapPickRef.current?.(ev.latlng.lat, ev.latlng.lng);
        };
        map.on('click', clickHandler);

        const fitPoints: [number, number][] = [];

        if (liveLat !== undefined && liveLng !== undefined) {
          const liveIcon = L.divIcon({
            className: 'ridenest-live-dot',
            html: '<div style="width:16px;height:16px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 0 0 5px rgba(37,99,235,0.28);"></div>',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          });
          const liveLayer = L.marker([liveLat, liveLng], { icon: liveIcon })
            .bindPopup('Your Live Location')
            .addTo(map);
          layersRef.current.push(liveLayer);
          fitPoints.push([liveLat, liveLng]);
        }

        for (const driver of driverMarkers) {
          const icon = createPinIcon(L, 'DRV', '#059669');
          const driverLayer = L.marker([driver.lat, driver.lng], { icon })
            .bindPopup(`${driver.label}${driver.vehicleType ? ` (${driver.vehicleType})` : ''}`)
            .addTo(map);
          layersRef.current.push(driverLayer);
        }

        for (const zone of clusterZones) {
          const circleLayer = L.circle([zone.lat, zone.lng], {
            color: '#059669',
            fillColor: '#10B981',
            fillOpacity: 0.14,
            weight: 2,
            radius: 1300,
          })
            .bindPopup(`${zone.name}${zone.demandLabel ? ` · ${zone.demandLabel} demand` : ''}`)
            .addTo(map);
          layersRef.current.push(circleLayer);

          const badge = createPinIcon(L, zone.demandLabel ? zone.demandLabel.toUpperCase() : 'HUB', '#047857');
          const badgeLayer = L.marker([zone.lat, zone.lng], { icon: badge })
            .bindPopup(`${zone.name}${zone.demandLabel ? ` · ${zone.demandLabel}` : ''}`)
            .addTo(map);
          layersRef.current.push(badgeLayer);
          fitPoints.push([zone.lat, zone.lng]);
        }

        if (pickupLat !== undefined && pickupLng !== undefined) {
          const pickupLayer = L.marker([pickupLat, pickupLng], {
            icon: createPinIcon(L, 'P', '#0286FF'),
          })
            .bindPopup(`Pickup: ${pickupLabel ?? 'Selected'}`)
            .addTo(map);
          layersRef.current.push(pickupLayer);
          fitPoints.push([pickupLat, pickupLng]);
        }

        if (dropLat !== undefined && dropLng !== undefined) {
          const dropLayer = L.marker([dropLat, dropLng], {
            icon: createPinIcon(L, 'D', '#F97316'),
          })
            .bindPopup(`Drop-off: ${dropLabel ?? 'Selected'}`)
            .addTo(map);
          layersRef.current.push(dropLayer);
          fitPoints.push([dropLat, dropLng]);
        }

        if (routeCoordinates.length > 1) {
          const latlngs: [number, number][] = routeCoordinates.map((pt) => [
            pt.latitude,
            pt.longitude,
          ]);
          const line = L.polyline(latlngs, {
            color: '#2563EB',
            weight: 5,
            opacity: 0.92,
          }).addTo(map);
          layersRef.current.push(line);
          map.fitBounds(line.getBounds(), { padding: [28, 28] });
        } else if (
          pickupLat !== undefined &&
          pickupLng !== undefined &&
          dropLat !== undefined &&
          dropLng !== undefined
        ) {
          const line = L.polyline(
            [
              [pickupLat, pickupLng],
              [dropLat, dropLng],
            ],
            {
              color: '#2563EB',
              weight: 5,
              opacity: 0.9,
              dashArray: '8 6',
            }
          ).addTo(map);
          layersRef.current.push(line);
          map.fitBounds(line.getBounds(), { padding: [32, 32] });
        } else if (fitPoints.length > 1) {
          map.fitBounds(L.latLngBounds(fitPoints), { padding: [36, 36] });
        } else if (fitPoints.length === 1) {
          map.setView(fitPoints[0], 14);
        }
      })
      .catch((err) => {
        if (active) {
          setMapError(err instanceof Error ? err.message : 'Unable to load OpenStreetMap.');
        }
      });

    return () => {
      active = false;
      if (mapRef.current && clickHandler) {
        mapRef.current.off('click', clickHandler);
      }
    };
  }, [
    clusterZones,
    driverMarkers,
    dropLabel,
    dropLat,
    dropLng,
    liveLat,
    liveLng,
    pickupLabel,
    pickupLat,
    pickupLng,
    routeCoordinates,
  ]);

  useEffect(() => {
    let active = true;
    loadLeaflet()
      .then((L) => {
        if (!active || !mapRef.current) return;
        if (movingLayerRef.current) {
          movingLayerRef.current.remove();
          movingLayerRef.current = null;
        }
        if (movingDriverLat !== undefined && movingDriverLng !== undefined) {
          const icon = L.divIcon({
            className: 'ridenest-moving-driver',
            html: `<div style="display:flex;align-items:center;justify-content:center;min-width:34px;height:30px;padding:0 8px;border-radius:9999px;background:#0E7A5A;color:#fff;font-weight:800;font-size:11px;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(14,122,90,0.55);white-space:nowrap;">LIVE DRV</div>`,
            iconSize: [58, 30],
            iconAnchor: [29, 15],
          });
          movingLayerRef.current = L.marker([movingDriverLat, movingDriverLng], { icon })
            .bindPopup(movingDriverLabel ?? 'Driver en route (Live)')
            .addTo(mapRef.current);
        }
      })
      .catch(() => {
        // Ignore live marker updates if map not ready yet
      });

    return () => {
      active = false;
    };
  }, [movingDriverLabel, movingDriverLat, movingDriverLng]);

  useEffect(() => {
    return () => {
      if (movingLayerRef.current) {
        movingLayerRef.current.remove();
        movingLayerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  if (!mapError) {
    return (
      <View className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        {pickTarget ? (
          <View className="px-3 py-1.5" style={{ backgroundColor: '#0E7A5A' }}>
            <Text className="text-center text-xs font-bold text-white">
              Click anywhere on OpenStreetMap to set {pickTarget === 'pickup' ? 'Pickup' : 'Drop-off'}
            </Text>
          </View>
        ) : null}
        <div
          ref={containerRef}
          style={{ width: '100%', height: 260, cursor: pickTarget ? 'crosshair' : 'grab' }}
        />
        <View className="flex-row flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-3.5 py-2">
          <Text className="text-[11px] font-bold text-slate-700">
            {distanceKm && durationMin
              ? `${distanceKm.toFixed(1)} km · ~${durationMin} min (${routeSource === 'osm_osrm' ? 'OSRM Route' : 'Estimated'})`
              : 'OpenStreetMap · Tap Pick on Map or search above'}
          </Text>
          <View className="flex-row items-center gap-2">
            {driverMarkers.length > 0 ? (
              <Text className="text-[11px] font-bold text-emerald-700">
                {driverMarkers.length} Driver{driverMarkers.length > 1 ? 's' : ''} nearby
              </Text>
            ) : null}
            {clusterName ? (
              <Text className="text-[11px] font-bold text-blue-600">{clusterName}</Text>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      accessibilityLabel="OpenStreetMap summary view"
      className="rounded-3xl border border-slate-200 bg-slate-50 p-4"
      style={styles.map}>
      <Text className="text-xs font-extrabold text-slate-900">OpenStreetMap Summary</Text>
      <Text className="mt-1 text-xs text-slate-600">{mapError}</Text>

      <View className="mt-3 rounded-2xl bg-white p-3">
        {liveLat !== undefined && liveLng !== undefined ? (
          <Text className="text-[11px] font-bold text-slate-700">
            LIVE GPS: {liveLat.toFixed(4)}, {liveLng.toFixed(4)}
          </Text>
        ) : null}
        <Text className="mt-1 text-[11px] font-bold text-blue-600">
          PICKUP: {pickupLabel ?? 'Not selected yet'}
        </Text>
        <Text className="mt-1.5 text-[11px] font-bold text-orange-600">
          DROP-OFF: {dropLabel ?? 'Not selected yet'}
        </Text>
        {driverMarkers.length > 0 ? (
          <Text className="mt-1.5 text-[11px] font-bold text-emerald-700">
            DRIVERS ON MAP: {driverMarkers.map((d) => d.label).join(', ')}
          </Text>
        ) : null}
        {distanceKm && durationMin ? (
          <Text className="mt-2 border-t border-slate-100 pt-2 text-xs font-bold text-slate-700">
            Route: {distanceKm.toFixed(1)} km · ~{durationMin} min
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    minHeight: 170,
  },
});
