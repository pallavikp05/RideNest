import { useUser } from '@clerk/expo';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RideMap } from '@/components/ride-map';
import { SavedRideRow } from '@/components/saved-ride-row';
import { RIDE_OPTIONS } from '@/constants/rides';
import { haversineKm, type PlaceSuggestion } from '@/constants/rural';
import { useClerkToken } from '@/hooks/use-clerk-token';
import { RideNestApi } from '@/services/api';
import { DeviceLocation } from '@/services/location';
import { useRideStore } from '@/store/ride-store';

type SearchField = 'pickup' | 'drop';

export default function RideHomeScreen() {
  const { user } = useUser();
  const getToken = useClerkToken();

  const {
    pickup,
    destination,
    liveLocation,
    nearbyDrivers,
    locationPermissionState,
    locationStatusMessage,
    routeQuote,
    bookingType,
    hoursAhead,
    seatsRequested,
    rideHistory,
    serviceHealth,
    setPickup,
    setDestination,
    setLiveLocation,
    setNearbyDrivers,
    setLocalClusters,
    setDestinationFromPlace,
    setLocationStatus,
    swapPickupAndDestination,
    setRouteQuote,
    setRideHistory,
    setServiceHealth,
    setUserRole,
  } = useRideStore();

  const [pickupQuery, setPickupQuery] = useState(pickup?.label ?? '');
  const [dropQuery, setDropQuery] = useState(destination?.label ?? '');
  const [activeField, setActiveField] = useState<SearchField>('drop');
  const [pickTarget, setPickTarget] = useState<SearchField | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [placesWarning, setPlacesWarning] = useState<string | null>(null);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [isLoadingRides, setIsLoadingRides] = useState(true);
  const [ridesError, setRidesError] = useState<string | null>(null);

  const [savedDisplayName, setSavedDisplayName] = useState<string>('');
  const firstName =
    savedDisplayName.trim().split(/\s+/)[0] || user?.firstName?.trim() || 'Rider';

  const loadAccountAndHistory = useCallback(async () => {
    setIsLoadingRides(true);
    setRidesError(null);
    try {
      const [health, token] = await Promise.all([RideNestApi.getHealth(), getToken()]);
      setServiceHealth(health);

      if (token) {
        const currentState = useRideStore.getState();
        const refLat = currentState.pickup?.lat ?? currentState.liveLocation?.lat;
        const refLng = currentState.pickup?.lng ?? currentState.liveLocation?.lng;
        const [meRes, bookingsRes, driversRes] = await Promise.all([
          RideNestApi.getMe(token),
          RideNestApi.getBookings(token),
          RideNestApi.getNearbyDrivers(token, refLat, refLng, currentState.pickup?.label),
        ]);
        setUserRole(meRes.user.role);
        if (meRes.user.fullName && meRes.user.fullName !== 'RideNest User') {
          setSavedDisplayName(meRes.user.fullName);
        }
        setRideHistory(bookingsRes.rides);
        setNearbyDrivers(driversRes.drivers);
        setLocalClusters(driversRes.clusters);
      }
    } catch (err) {
      setRidesError(err instanceof Error ? err.message : 'Could not load ride history.');
    } finally {
      setIsLoadingRides(false);
    }
  }, [getToken, setLocalClusters, setNearbyDrivers, setRideHistory, setServiceHealth, setUserRole]);

  useFocusEffect(
    useCallback(() => {
      void loadAccountAndHistory();
    }, [loadAccountAndHistory])
  );

  const detectCurrentGpsPickup = useCallback(async () => {
    try {
      const permission = await DeviceLocation.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationStatus(
          'denied',
          'Location permission denied. Search or pick your pickup on OpenStreetMap.'
        );
        return;
      }
      const position = await DeviceLocation.getCurrentPositionAsync({
        accuracy: DeviceLocation.Accuracy.Balanced,
      });
      const { latitude, longitude } = position.coords;
      const token = await getToken();
      let label = `Current GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
      if (token) {
        try {
          const geo = await RideNestApi.reverseGeocode(token, latitude, longitude);
          label = geo.label;
        } catch {
          // Keep coordinate label if geocoding fails.
        }
      }
      setLiveLocation({ lat: latitude, lng: longitude });
      setPickup({
        label,
        lat: latitude,
        lng: longitude,
        source: 'gps',
      });
      setPickupQuery(label);
      setLocationStatus('granted', `GPS ready · ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      if (token) {
        try {
          const driversRes = await RideNestApi.getNearbyDrivers(token, latitude, longitude, label);
          setNearbyDrivers(driversRes.drivers);
          setLocalClusters(driversRes.clusters);
        } catch {
          // Ignore driver refresh error.
        }
      }
    } catch {
      setLocationStatus(
        'denied',
        'GPS unavailable on this device/browser. Search or tap OpenStreetMap to pick pickup manually.'
      );
    }
  }, [getToken, setLiveLocation, setLocalClusters, setLocationStatus, setNearbyDrivers, setPickup]);

  useEffect(() => {
    if (locationPermissionState !== 'checking' || pickup) return;
    let active = true;
    void (async () => {
      if (active) await detectCurrentGpsPickup();
    })();
    return () => {
      active = false;
    };
  }, [detectCurrentGpsPickup, locationPermissionState, pickup]);

  const activeQuery = activeField === 'pickup' ? pickupQuery : dropQuery;
  const activeSelectedLabel = activeField === 'pickup' ? pickup?.label : destination?.label;

  useEffect(() => {
    const trimmed = activeQuery.trim();
    if (trimmed.length < 2 || (activeSelectedLabel && trimmed === activeSelectedLabel)) {
      return;
    }

    const timer = setTimeout(() => {
      void (async () => {
        setIsSearchingPlaces(true);
        try {
          const token = await getToken();
          const res = await RideNestApi.searchPlaces(
            token,
            trimmed,
            pickup?.lat,
            pickup?.lng
          );
          setSuggestions(res.predictions);
          if (res.warning) {
            setPlacesWarning(res.warning);
          } else if (res.predictions.length === 0) {
            setPlacesWarning(
              'No places matched that search. Try a main town/road name or tap Pick on Map.'
            );
          } else {
            setPlacesWarning(null);
          }
        } catch (err) {
          setSuggestions([]);
          setPlacesWarning(
            err instanceof Error ? err.message : 'OpenStreetMap place lookup failed.'
          );
        } finally {
          setIsSearchingPlaces(false);
        }
      })();
    }, 280);

    return () => clearTimeout(timer);
  }, [activeQuery, activeSelectedLabel, getToken, pickup?.lat, pickup?.lng]);

  useEffect(() => {
    if (!pickup) return;
    let active = true;
    void (async () => {
      try {
        const token = await getToken();
        if (!token || !active) return;
        const driversRes = await RideNestApi.getNearbyDrivers(
          token,
          pickup.lat,
          pickup.lng,
          pickup.label
        );
        if (active) {
          setNearbyDrivers(driversRes.drivers);
          setLocalClusters(driversRes.clusters);
        }
      } catch {
        // Ignore transient driver refresh failure.
      }
    })();
    return () => {
      active = false;
    };
  }, [getToken, pickup, setLocalClusters, setNearbyDrivers]);

  useEffect(() => {
    if (!pickup || !destination) {
      return;
    }

    let active = true;
    void (async () => {
      setRouteError(null);
      setIsLoadingRoute(true);
      try {
        const token = await getToken();
        const quote = await RideNestApi.getDirectionsAndFares(token, {
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          dropLat: destination.lat,
          dropLng: destination.lng,
          pickupLabel: pickup.label,
          dropLabel: destination.label,
          bookingType,
          hoursAhead: bookingType === 'advance' ? hoursAhead : undefined,
          seatsRequested,
        });
        if (active) setRouteQuote(quote);
      } catch (err) {
        if (active) {
          setRouteError(err instanceof Error ? err.message : 'Could not compute route.');
        }
      } finally {
        if (active) setIsLoadingRoute(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [bookingType, destination, getToken, hoursAhead, pickup, seatsRequested, setRouteQuote]);

  const handleSelectSuggestion = (place: PlaceSuggestion) => {
    if (activeField === 'pickup') {
      setPickup({
        label: place.primaryText,
        lat: place.lat,
        lng: place.lng,
        source: 'osm_nominatim',
      });
      setPickupQuery(place.primaryText);
    } else {
      setDestinationFromPlace(place);
      setDropQuery(place.primaryText);
    }
    setSuggestions([]);
    setPlacesWarning(null);
  };

  const handleMapPick = async (lat: number, lng: number) => {
    const target = pickTarget ?? (pickup ? 'drop' : 'pickup');
    const token = await getToken();
    let label = `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    if (token) {
      try {
        const geo = await RideNestApi.reverseGeocode(token, lat, lng);
        label = geo.label;
      } catch {
        // Keep coordinate label if geocoding is unavailable.
      }
    }

    if (target === 'pickup') {
      setPickup({ label, lat, lng, source: 'map_pin' });
      setPickupQuery(label);
    } else {
      setDestination({ label, lat, lng, source: 'map_pin' });
      setDropQuery(label);
    }
    setPickTarget(null);
    setSuggestions([]);
  };

  const handleSwap = () => {
    const nextPickupLabel = destination?.label ?? dropQuery;
    const nextDropLabel = pickup?.label ?? pickupQuery;
    swapPickupAndDestination();
    setPickupQuery(nextPickupLabel);
    setDropQuery(nextDropLabel);
  };

  const driverMarkers = useMemo(
    () =>
      nearbyDrivers.map((d) => ({
        id: d.id,
        label: d.name,
        lat: d.currentLat,
        lng: d.currentLng,
        vehicleType: d.vehicleType,
      })),
    [nearbyDrivers]
  );

  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <ScrollView
        contentContainerClassName="mx-auto w-full max-w-xl px-5 pb-10 pt-3"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-xs font-semibold text-slate-500">Hello, {firstName}</Text>
            <Text className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">
              RideNest
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => router.push('/profile')}
            className="h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-blue-100">
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} className="h-full w-full" />
            ) : (
              <Text className="text-base font-extrabold text-blue-600">
                {firstName.slice(0, 1).toUpperCase()}
              </Text>
            )}
          </Pressable>
        </View>

        {/* Service Boundary Status */}
        {serviceHealth ? (
          <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
            <Text className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Service Status
            </Text>
            <Text className="mt-1 text-xs text-slate-700">
              DB: {serviceHealth.services.neonDatabaseConfigured ? 'Neon PostgreSQL' : 'Dev Store'} ·{' '}
              Map: OpenStreetMap (Free) ·{' '}
              Stripe: {serviceHealth.services.stripeConfigured ? 'Connected' : 'Cash Mode'}
            </Text>
          </View>
        ) : null}

        {/* Manual Pickup + Drop Search Card */}
        <View className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          {/* Pickup */}
          <View className="flex-row items-center justify-between">
            <Text className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Pickup Location
            </Text>
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => {
                  setLocationStatus('checking', 'Detecting your current GPS location…');
                  void detectCurrentGpsPickup();
                }}>
                <Text className="text-[11px] font-bold text-blue-600">Use GPS</Text>
              </Pressable>
              <Pressable onPress={() => setPickTarget((prev) => (prev === 'pickup' ? null : 'pickup'))}>
                <Text className="text-[11px] font-bold text-emerald-700">
                  {pickTarget === 'pickup' ? 'Tap map…' : 'Pick on Map'}
                </Text>
              </Pressable>
            </View>
          </View>

          <TextInput
            accessibilityLabel="Pickup location"
            placeholder="Search pickup location (OpenStreetMap)…"
            placeholderTextColor="#94A3B8"
            value={pickupQuery}
            onFocus={() => setActiveField('pickup')}
            onChangeText={(text) => {
              setActiveField('pickup');
              setPickupQuery(text);
              if (!text.trim()) setSuggestions([]);
              if (pickup && text !== pickup.label) {
                setPickup(null);
                setRouteQuote(null);
              }
            }}
            className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
          />
          <Text className="mt-1 text-[11px] text-slate-500">{locationStatusMessage}</Text>

          {/* Swap row */}
          <View className="my-2.5 flex-row items-center">
            <View className="h-px flex-1 bg-slate-100" />
            <Pressable
              accessibilityRole="button"
              onPress={handleSwap}
              className="mx-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
              <Text className="text-[11px] font-bold text-slate-700">⇅ Swap</Text>
            </Pressable>
            <View className="h-px flex-1 bg-slate-100" />
          </View>

          {/* Drop */}
          <View className="flex-row items-center justify-between">
            <Text className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Drop-off Location
            </Text>
            <Pressable onPress={() => setPickTarget((prev) => (prev === 'drop' ? null : 'drop'))}>
              <Text className="text-[11px] font-bold text-emerald-700">
                {pickTarget === 'drop' ? 'Tap map…' : 'Pick on Map'}
              </Text>
            </Pressable>
          </View>

          <TextInput
            accessibilityLabel="Drop-off location"
            placeholder="Search destination (OpenStreetMap)…"
            placeholderTextColor="#94A3B8"
            value={dropQuery}
            onFocus={() => setActiveField('drop')}
            onChangeText={(text) => {
              setActiveField('drop');
              setDropQuery(text);
              if (!text.trim()) setSuggestions([]);
              if (destination && text !== destination.label) {
                setDestination(null);
                setRouteQuote(null);
              }
            }}
            className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
          />

          {/* Autocomplete status & results */}
          {isSearchingPlaces ? (
            <View className="mt-2 flex-row items-center gap-2">
              <ActivityIndicator size="small" color="#0286FF" />
              <Text className="text-xs text-slate-500">Searching OpenStreetMap…</Text>
            </View>
          ) : null}

          {placesWarning ? (
            <View className="mt-2 rounded-xl bg-amber-50 p-2.5">
              <Text className="text-xs font-medium text-amber-800">{placesWarning}</Text>
            </View>
          ) : null}

          {suggestions.length > 0 ? (
            <View className="mt-2 rounded-2xl border border-slate-200 bg-white">
              {suggestions.map((item) => (
                <Pressable
                  key={item.placeId}
                  onPress={() => handleSelectSuggestion(item)}
                  className="border-b border-slate-100 px-3 py-2.5 last:border-b-0">
                  <Text className="text-xs font-bold text-slate-900">{item.primaryText}</Text>
                  <Text className="text-[11px] text-slate-500">{item.secondaryText}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {routeError ? (
            <Text className="mt-2 text-xs font-medium text-rose-600">{routeError}</Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={!pickup || !destination || isLoadingRoute || !routeQuote}
            onPress={() => router.push('/(home)/choose-rider')}
            className={`mt-4 flex-row items-center justify-center rounded-2xl py-3.5 ${
              pickup && destination && routeQuote && !isLoadingRoute
                ? 'bg-blue-600'
                : 'bg-blue-300'
            }`}>
            {isLoadingRoute ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="text-sm font-extrabold text-white">
                {pickup && destination && routeQuote
                  ? `Choose Ride · ${routeQuote.directions.distanceKm.toFixed(1)} km (~${routeQuote.directions.durationMin} min)`
                  : 'Pick both Pickup and Drop-off to continue'}
              </Text>
            )}
          </Pressable>
        </View>

        {/* OpenStreetMap */}
        <View className="mt-5">
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-base font-extrabold text-slate-900">OpenStreetMap Live View</Text>
            {routeQuote ? (
              <View className="rounded-full bg-emerald-100 px-2.5 py-1">
                <Text className="text-[11px] font-bold text-emerald-800">
                  {routeQuote.cluster.name}
                </Text>
              </View>
            ) : null}
          </View>
          <RideMap
            pickupLat={pickup?.lat}
            pickupLng={pickup?.lng}
            pickupLabel={pickup?.label}
            dropLat={destination?.lat}
            dropLng={destination?.lng}
            dropLabel={destination?.label}
            liveLat={liveLocation?.lat}
            liveLng={liveLocation?.lng}
            driverMarkers={driverMarkers}
            routeCoordinates={routeQuote?.directions.coordinates}
            distanceKm={routeQuote?.directions.distanceKm}
            durationMin={routeQuote?.directions.durationMin}
            routeSource={routeQuote?.directions.source}
            clusterName={routeQuote?.cluster.name}
            pickTarget={pickTarget}
            onMapPick={(lat, lng) => void handleMapPick(lat, lng)}
          />
        </View>

        {/* Available Drivers Now (when Pickup + Drop-off selected) */}
        {pickup && destination ? (
          <View className="mt-4 rounded-3xl border border-emerald-200 bg-white p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-extrabold text-slate-900">
                Available Drivers Now ({nearbyDrivers.length})
              </Text>
              {routeQuote ? (
                <Text className="text-[11px] font-bold text-emerald-700">
                  {routeQuote.cluster.name}
                </Text>
              ) : null}
            </View>
            <Text className="mt-0.5 text-[11px] text-slate-500">
              Drivers active in your location — tap Choose Ride above to select your ride & send to Driver Dashboard.
            </Text>

            <View className="mt-3 gap-2">
              {nearbyDrivers.slice(0, 4).map((drv) => {
                const tierMeta = RIDE_OPTIONS.find((t) => t.id === drv.vehicleType);
                const distKm = haversineKm(pickup.lat, pickup.lng, drv.currentLat, drv.currentLng);
                return (
                  <View
                    key={drv.id}
                    className="flex-row items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                    <View className="flex-row items-center gap-2.5">
                      <Text className="text-lg">{tierMeta?.icon ?? '🚗'}</Text>
                      <View>
                        <Text className="text-xs font-extrabold text-slate-900">
                          {drv.name} · {tierMeta?.name ?? drv.vehicleType}
                        </Text>
                        <Text className="text-[11px] text-slate-500">
                          {drv.vehicleNumber} · {distKm.toFixed(1)} km from pickup
                        </Text>
                      </View>
                    </View>
                    <View className="rounded-full bg-emerald-100 px-2.5 py-1">
                      <Text className="text-[10px] font-extrabold text-emerald-800">
                        Online
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Recent Rides */}
        <View className="mt-5 flex-row items-center justify-between">
          <Text className="text-base font-extrabold text-slate-900">Your Booked Rides</Text>
          <Pressable onPress={() => router.push('/my-rides')}>
            <Text className="text-xs font-bold text-blue-600">View all</Text>
          </Pressable>
        </View>
        <View className="mt-2 rounded-3xl border border-slate-200 bg-white px-4 py-1">
          {isLoadingRides ? (
            <Text className="py-5 text-center text-xs text-slate-500">Loading your rides…</Text>
          ) : ridesError ? (
            <Text className="py-4 text-center text-xs text-rose-600">{ridesError}</Text>
          ) : rideHistory.length === 0 ? (
            <Text className="py-5 text-center text-xs text-slate-500">
              No rides booked yet. Pick your pickup & drop-off above to create a ride.
            </Text>
          ) : (
            rideHistory.slice(0, 3).map((ride) => <SavedRideRow key={ride.id} ride={ride} />)
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
