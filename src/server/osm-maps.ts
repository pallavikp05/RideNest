import { haversineKm, inferClusterAndCorridor, type PlaceSuggestion } from '@/constants/rural';

export type RoutePoint = {
  latitude: number;
  longitude: number;
};

export type DirectionsResult = {
  distanceKm: number;
  durationMin: number;
  polyline: string;
  coordinates: RoutePoint[];
  source: 'osm_osrm' | 'haversine_estimate';
  warning?: string;
};

const OSM_HEADERS = {
  Accept: 'application/json',
  'Accept-Language': 'en',
  'User-Agent': 'RideNest-App/1.0 (https://github.com/pallavikp05/RideNest)',
};

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ label: string; source: 'osm_nominatim' | 'coordinates_fallback' }> {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('zoom', '16');

    const res = await fetch(url.toString(), { headers: OSM_HEADERS });
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        name?: string;
        address?: {
          road?: string;
          suburb?: string;
          village?: string;
          town?: string;
          city?: string;
          state_district?: string;
        };
      };

      const addr = data.address;
      const parts = [
        data.name || addr?.road,
        addr?.suburb || addr?.village || addr?.town || addr?.city,
      ].filter(Boolean);

      const label =
        parts.length > 0
          ? parts.join(', ')
          : data.display_name?.split(',').slice(0, 3).join(', ').trim();

      if (label) {
        return { label, source: 'osm_nominatim' };
      }
    }
  } catch {
    // Fall back to explicit coordinates if Nominatim is temporarily unreachable.
  }

  return {
    label: `Pinned Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    source: 'coordinates_fallback',
  };
}

async function queryNominatim(
  trimmed: string,
  options: { biasLat?: number; biasLng?: number; bounded?: boolean; limit?: number }
) {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('q', trimmed);
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('dedupe', '1');
  url.searchParams.set('limit', String(options.limit ?? 6));
  url.searchParams.set('countrycodes', 'in');

  if (options.biasLat !== undefined && options.biasLng !== undefined) {
    const delta = options.bounded ? 0.35 : 0.65;
    url.searchParams.set(
      'viewbox',
      `${options.biasLng - delta},${options.biasLat + delta},${options.biasLng + delta},${options.biasLat - delta}`
    );
    if (options.bounded) {
      url.searchParams.set('bounded', '1');
    }
  }

  const res = await fetch(url.toString(), { headers: OSM_HEADERS });
  if (!res.ok) {
    throw new Error(`OpenStreetMap Nominatim returned ${res.status}`);
  }

  return (await res.json()) as {
    place_id: number;
    display_name: string;
    name?: string;
    lat: string;
    lon: string;
    address?: {
      road?: string;
      suburb?: string;
      village?: string;
      town?: string;
      city?: string;
      state?: string;
    };
  }[];
}

export async function searchPlaces(
  query: string,
  biasLat?: number,
  biasLng?: number
): Promise<{
  configured: boolean;
  predictions: PlaceSuggestion[];
  source: 'osm_nominatim';
  warning?: string;
}> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return {
      configured: true,
      predictions: [],
      source: 'osm_nominatim',
    };
  }

  try {
    const hasBias = biasLat !== undefined && biasLng !== undefined;
    const [nearbyItems, widerItems] = await Promise.all([
      hasBias
        ? queryNominatim(trimmed, { biasLat, biasLng, bounded: true, limit: 5 }).catch(() => [])
        : Promise.resolve([]),
      queryNominatim(trimmed, { biasLat, biasLng, bounded: false, limit: 6 }),
    ]);

    const seen = new Set<number>();
    const items = [...nearbyItems, ...widerItems]
      .filter((item) => {
        if (seen.has(item.place_id)) return false;
        seen.add(item.place_id);
        return true;
      })
      .slice(0, 8);

    const predictions: PlaceSuggestion[] = items.map((item) => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      const addr = item.address;
      const primary =
        item.name ||
        addr?.road ||
        addr?.suburb ||
        addr?.village ||
        addr?.town ||
        item.display_name.split(',')[0]?.trim() ||
        item.display_name;
      const secondary = item.display_name
        .split(',')
        .slice(1, 4)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(', ');
      const inferred = inferClusterAndCorridor(lat, lng, lat, lng, item.display_name);
      const approxDist =
        biasLat !== undefined && biasLng !== undefined
          ? `${haversineKm(biasLat, biasLng, lat, lng).toFixed(1)} km away`
          : null;

      return {
        placeId: `osm-${item.place_id}`,
        description: item.display_name,
        primaryText: primary,
        secondaryText: [approxDist, secondary || 'OpenStreetMap'].filter(Boolean).join(' · '),
        lat,
        lng,
        clusterId: inferred.clusterId,
        source: 'osm_nominatim',
      };
    });

    return {
      configured: true,
      predictions,
      source: 'osm_nominatim',
    };
  } catch (err) {
    return {
      configured: true,
      predictions: [],
      source: 'osm_nominatim',
      warning: `OpenStreetMap search unavailable right now (${err instanceof Error ? err.message : 'network error'}). You can still tap directly on the map or use GPS.`,
    };
  }
}

export async function computeDirections(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): Promise<DirectionsResult> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });

    if (res.ok) {
      const data = (await res.json()) as {
        code?: string;
        routes?: {
          distance?: number;
          duration?: number;
          geometry?: { coordinates?: [number, number][] };
        }[];
      };

      const route = data.routes?.[0];
      if (data.code === 'Ok' && route?.distance && route?.duration) {
        const coords: RoutePoint[] = (route.geometry?.coordinates ?? []).map(([lng, lat]) => ({
          latitude: lat,
          longitude: lng,
        }));

        return {
          distanceKm: Number((route.distance / 1000).toFixed(2)),
          durationMin: Math.max(3, Math.round(route.duration / 60)),
          polyline: '',
          coordinates:
            coords.length > 1
              ? coords
              : [
                  { latitude: originLat, longitude: originLng },
                  { latitude: destLat, longitude: destLng },
                ],
          source: 'osm_osrm',
        };
      }
    }
  } catch {
    // Fall back to Haversine estimate if OSRM is temporarily unreachable.
  }

  const straightKm = haversineKm(originLat, originLng, destLat, destLng);
  const roadKm = Number(Math.max(1.2, straightKm * 1.25).toFixed(2));
  const durationMin = Math.max(4, Math.round((roadKm / 30) * 60));

  return {
    distanceKm: roadKm,
    durationMin,
    polyline: '',
    coordinates: [
      { latitude: originLat, longitude: originLng },
      { latitude: destLat, longitude: destLng },
    ],
    source: 'haversine_estimate',
    warning: 'OSRM routing temporarily unavailable; showing road-factor distance estimate.',
  };
}
