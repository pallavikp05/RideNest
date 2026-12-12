import type { ComponentType } from 'react';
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

type NativeMapsModule = {
  default: ComponentType<Record<string, unknown>>;
  Marker: ComponentType<Record<string, unknown>>;
  Polyline: ComponentType<Record<string, unknown>>;
  UrlTile: ComponentType<Record<string, unknown>>;
  Circle?: ComponentType<Record<string, unknown>>;
};

declare const require: (id: string) => NativeMapsModule;

function tryLoadNativeMaps(): NativeMapsModule | null {
  try {
    return require('react-native-maps');
  } catch {
    return null;
  }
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
  const nativeMaps = tryLoadNativeMaps();

  if (nativeMaps?.default) {
    const MapView = nativeMaps.default;
    const { Marker, Polyline, UrlTile, Circle } = nativeMaps;
    const baseLat = pickupLat ?? liveLat ?? dropLat ?? 12.9716;
    const baseLng = pickupLng ?? liveLng ?? dropLng ?? 77.5946;
    const centerLat =
      pickupLat !== undefined && dropLat !== undefined ? (pickupLat + dropLat) / 2 : baseLat;
    const centerLng =
      pickupLng !== undefined && dropLng !== undefined ? (pickupLng + dropLng) / 2 : baseLng;
    const latDelta =
      pickupLat !== undefined && dropLat !== undefined
        ? Math.max(0.03, Math.abs(pickupLat - dropLat) * 1.8)
        : 0.04;
    const lngDelta =
      pickupLng !== undefined && dropLng !== undefined
        ? Math.max(0.03, Math.abs(pickupLng - dropLng) * 1.8)
        : 0.04;

    return (
      <View className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-100" style={styles.map}>
        {pickTarget ? (
          <View className="bg-blue-600 px-3 py-1.5">
            <Text className="text-center text-xs font-bold text-white">
              Tap the OpenStreetMap view to set {pickTarget === 'pickup' ? 'Pickup' : 'Drop-off'}
            </Text>
          </View>
        ) : null}
        <MapView
          mapType="none"
          showsUserLocation={true}
          style={{ flex: 1, minHeight: 230 }}
          onPress={(e: { nativeEvent?: { coordinate?: { latitude: number; longitude: number } } }) => {
            const coord = e.nativeEvent?.coordinate;
            if (coord && onMapPick) {
              onMapPick(coord.latitude, coord.longitude);
            }
          }}
          region={{
            latitude: centerLat,
            longitude: centerLng,
            latitudeDelta: latDelta,
            longitudeDelta: lngDelta,
          }}>
          {UrlTile ? (
            <UrlTile
              urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              maximumZ={19}
              flipY={false}
              shouldReplaceMapContent={true}
            />
          ) : null}
          {liveLat !== undefined && liveLng !== undefined ? (
            <Marker
              coordinate={{ latitude: liveLat, longitude: liveLng }}
              title="Live Location"
              description="Your current GPS position"
              pinColor="#2563EB"
            />
          ) : null}
          {clusterZones.map((zone) =>
            Circle ? (
              <Circle
                key={`circle-${zone.id}`}
                center={{ latitude: zone.lat, longitude: zone.lng }}
                radius={1300}
                strokeColor="#059669"
                fillColor="rgba(16, 185, 129, 0.16)"
                strokeWidth={2}
              />
            ) : null
          )}
          {clusterZones.map((zone) => (
            <Marker
              key={`hub-${zone.id}`}
              coordinate={{ latitude: zone.lat, longitude: zone.lng }}
              title={zone.name}
              description={zone.demandLabel ? `${zone.demandLabel} demand` : 'Rural Cluster Hub'}
              pinColor="#047857"
            />
          ))}
          {driverMarkers.map((driver) => (
            <Marker
              key={driver.id}
              coordinate={{ latitude: driver.lat, longitude: driver.lng }}
              title={driver.label}
              description={driver.vehicleType ?? 'Available Driver'}
              pinColor="#059669"
            />
          ))}
          {pickupLat !== undefined && pickupLng !== undefined ? (
            <Marker
              coordinate={{ latitude: pickupLat, longitude: pickupLng }}
              title="Pickup"
              description={pickupLabel ?? 'Pickup'}
              pinColor="#0286FF"
            />
          ) : null}
          {dropLat !== undefined && dropLng !== undefined ? (
            <Marker
              coordinate={{ latitude: dropLat, longitude: dropLng }}
              title="Destination"
              description={dropLabel ?? 'Drop-off'}
              pinColor="#F97316"
            />
          ) : null}
          {movingDriverLat !== undefined && movingDriverLng !== undefined ? (
            <Marker
              coordinate={{ latitude: movingDriverLat, longitude: movingDriverLng }}
              title="Live Driver"
              description={movingDriverLabel ?? 'Driver en route'}
              pinColor="#0E7A5A"
            />
          ) : null}
          {routeCoordinates.length > 1 ? (
            <Polyline
              coordinates={routeCoordinates}
              strokeColor="#2563EB"
              strokeWidth={4}
            />
          ) : pickupLat !== undefined &&
            pickupLng !== undefined &&
            dropLat !== undefined &&
            dropLng !== undefined ? (
            <Polyline
              coordinates={[
                { latitude: pickupLat, longitude: pickupLng },
                { latitude: dropLat, longitude: dropLng },
              ]}
              strokeColor="#2563EB"
              strokeWidth={4}
            />
          ) : null}
        </MapView>
        {distanceKm && durationMin ? (
          <View className="flex-row items-center justify-between border-t border-slate-100 bg-white px-3.5 py-2">
            <Text className="text-xs font-bold text-slate-700">
              {distanceKm.toFixed(1)} km · ~{durationMin} min ({routeSource === 'osm_osrm' ? 'OSRM Route' : 'Estimated'})
            </Text>
            {clusterName ? (
              <Text className="text-xs font-bold text-emerald-700">{clusterName}</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View
      accessibilityLabel="OpenStreetMap route summary"
      className="rounded-3xl border border-slate-200 bg-slate-50 p-4"
      style={styles.map}>
      <Text className="text-xs font-extrabold text-slate-900">OpenStreetMap Summary</Text>
      <View className="mt-2 rounded-2xl bg-white p-3">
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
            DRIVERS: {driverMarkers.map((d) => d.label).join(', ')}
          </Text>
        ) : null}
        {distanceKm && durationMin ? (
          <Text className="mt-2 border-t border-slate-100 pt-2 text-xs font-bold text-slate-700">
            {distanceKm.toFixed(1)} km · ~{durationMin} min ({routeSource === 'osm_osrm' ? 'OSRM Route' : 'Estimated'})
            {clusterName ? ` · ${clusterName}` : ''}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    minHeight: 185,
  },
});
