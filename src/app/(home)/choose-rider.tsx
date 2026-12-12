import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RideMap } from '@/components/ride-map';
import { getTranslations } from '@/constants/i18n';
import { useClerkToken } from '@/hooks/use-clerk-token';
import { RideNestApi } from '@/services/api';
import { useRideStore } from '@/store/ride-store';

const PRESET_HOURS = [2, 4, 8, 12, 24] as const;

export default function ChooseRiderScreen() {
  const getToken = useClerkToken();

  const {
    language,
    userRole,
    pickup,
    destination,
    liveLocation,
    nearbyDrivers,
    routeQuote,
    selectedTier,
    seatsRequested,
    bookingType,
    hoursAhead,
    setRouteQuote,
    setSelectedTier,
    setSeatsRequested,
    setBookingType,
    setHoursAhead,
  } = useRideStore();
  const t = getTranslations(language);

  const [isRefreshingQuote, setIsRefreshingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const isAdvanceOnly = Boolean(
    routeQuote && (routeQuote.advanceOnly || routeQuote.directions.distanceKm > 50)
  );

  useEffect(() => {
    if (isAdvanceOnly && bookingType !== 'advance') {
      setBookingType('advance');
    }
  }, [bookingType, isAdvanceOnly, setBookingType]);

  useEffect(() => {
    if (!pickup || !destination) return;
    let active = true;
    void (async () => {
      setIsRefreshingQuote(true);
      setQuoteError(null);
      try {
        const token = await getToken();
        const quote = await RideNestApi.getDirectionsAndFares(token, {
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          dropLat: destination.lat,
          dropLng: destination.lng,
          pickupLabel: pickup.label,
          dropLabel: destination.label,
          bookingType: isAdvanceOnly ? 'advance' : bookingType,
          hoursAhead: isAdvanceOnly || bookingType === 'advance' ? hoursAhead : undefined,
          seatsRequested,
        });
        if (active) setRouteQuote(quote);
      } catch (err) {
        if (active) {
          setQuoteError(err instanceof Error ? err.message : 'Could not update fare quote.');
        }
      } finally {
        if (active) setIsRefreshingQuote(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [
    bookingType,
    destination,
    getToken,
    hoursAhead,
    isAdvanceOnly,
    pickup,
    seatsRequested,
    setRouteQuote,
  ]);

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

  if (userRole === 'driver') {
    return <Redirect href="/(home)/driver" />;
  }

  if (!pickup || !destination || !routeQuote) {
    return <Redirect href="/(home)/home" />;
  }

  const selectedEstimate =
    routeQuote.estimates.find((item) => item.tierId === selectedTier) ?? routeQuote.estimates[0];

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: '#F6F8F5' }}>
      <View className="mx-auto w-full max-w-xl flex-1">
        {/* Top bar */}
        <View className="flex-row items-center justify-between px-5 py-3">
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white">
            <Text className="text-2xl font-bold text-[#111827]">‹</Text>
          </Pressable>
          <View className="items-center">
            <Text className="text-base font-extrabold text-[#111827]">{t.chooseDriverTitle}</Text>
            <Text className="text-[11px] text-slate-500">
              {routeQuote.cluster.name} · {routeQuote.cluster.corridor}
            </Text>
          </View>
          <View className="w-10" />
        </View>

        <ScrollView contentContainerClassName="px-5 pb-6" showsVerticalScrollIndicator={false}>
          <RideMap
            pickupLat={pickup.lat}
            pickupLng={pickup.lng}
            pickupLabel={pickup.label}
            dropLat={destination.lat}
            dropLng={destination.lng}
            dropLabel={destination.label}
            liveLat={liveLocation?.lat}
            liveLng={liveLocation?.lng}
            driverMarkers={driverMarkers}
            routeCoordinates={routeQuote.directions.coordinates}
            distanceKm={routeQuote.directions.distanceKm}
            durationMin={routeQuote.directions.durationMin}
            routeSource={routeQuote.directions.source}
            clusterName={routeQuote.cluster.name}
          />

          {/* > 50 km Rule Banner */}
          {isAdvanceOnly ? (
            <View className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                Advance Booking Only ({routeQuote.directions.distanceKm.toFixed(1)} km)
              </Text>
              <Text className="mt-0.5 text-xs text-amber-800">
                Trips over 50 km require Advance Booking (2–24 hours ahead) for rural cluster scheduling. Instant Booking is disabled.
              </Text>
            </View>
          ) : null}

          {/* Booking Type */}
          <Text className="mt-5 text-sm font-extrabold text-[#111827]">{t.bookingMode}</Text>
          <View className="mt-2 flex-row gap-2.5">
            {(['instant', 'advance'] as const).map((mode) => {
              const active = bookingType === mode;
              const disabled = mode === 'instant' && isAdvanceOnly;
              return (
                <Pressable
                  key={mode}
                  disabled={disabled}
                  onPress={() => setBookingType(mode)}
                  className="flex-1 rounded-xl border p-3.5"
                  style={{
                    borderColor: active ? '#0E7A5A' : '#E2E8F0',
                    backgroundColor: active ? '#F0FDF9' : '#FFFFFF',
                    opacity: disabled ? 0.45 : 1,
                  }}>
                  <Text
                    className="text-sm font-extrabold"
                    style={{ color: active ? '#0E7A5A' : '#111827' }}>
                    {mode === 'instant'
                      ? disabled
                        ? 'Instant (Disabled >50km)'
                        : t.instantRide
                      : t.advancePool}
                  </Text>
                  <Text className="mt-1 text-[11px] text-slate-500">
                    {mode === 'instant'
                      ? 'Cluster-matched nearby driver'
                      : 'Pool compatible cluster rides · same fare'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 2-24h Advance Picker */}
          {bookingType === 'advance' ? (
            <View className="mt-3 rounded-2xl border border-slate-200 bg-white p-3.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-extrabold text-[#111827]">
                  Schedule pickup ({hoursAhead} hours ahead)
                </Text>
                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => setHoursAhead(Math.max(2, hoursAhead - 1))}
                    className="h-7 w-7 items-center justify-center rounded-lg bg-slate-100">
                    <Text className="text-sm font-extrabold text-[#111827]">−</Text>
                  </Pressable>
                  <Text className="w-9 text-center text-xs font-extrabold text-[#0E7A5A]">
                    {hoursAhead}h
                  </Text>
                  <Pressable
                    onPress={() => setHoursAhead(Math.min(24, hoursAhead + 1))}
                    className="h-7 w-7 items-center justify-center rounded-lg bg-slate-100">
                    <Text className="text-sm font-extrabold text-[#111827]">+</Text>
                  </Pressable>
                </View>
              </View>

              <View className="mt-2.5 flex-row flex-wrap gap-2">
                {PRESET_HOURS.map((hours) => (
                  <Pressable
                    key={hours}
                    onPress={() => setHoursAhead(hours)}
                    className="rounded-xl px-3 py-1.5"
                    style={{
                      backgroundColor: hoursAhead === hours ? '#0E7A5A' : '#F1F5F9',
                    }}>
                    <Text
                      className="text-xs font-bold"
                      style={{ color: hoursAhead === hours ? '#FFFFFF' : '#111827' }}>
                      {hours}h
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View className="mt-3 flex-row items-center justify-between border-t border-slate-100 pt-2.5">
                <Text className="text-xs font-bold text-slate-700">Seats needed</Text>
                <View className="flex-row items-center gap-2">
                  {[1, 2, 3, 4].map((count) => (
                    <Pressable
                      key={count}
                      onPress={() => setSeatsRequested(count)}
                      className="h-7 w-7 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: seatsRequested === count ? '#0E7A5A' : '#F1F5F9',
                      }}>
                      <Text
                        className="text-xs font-extrabold"
                        style={{ color: seatsRequested === count ? '#FFFFFF' : '#111827' }}>
                        {count}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          ) : null}

          {quoteError ? (
            <Text className="mt-2 text-xs font-medium text-rose-600">{quoteError}</Text>
          ) : null}

          {/* Ride Options */}
          <View className="mt-5 flex-row items-center justify-between">
            <Text className="text-sm font-extrabold text-[#111827]">{t.availableVehicles}</Text>
            {isRefreshingQuote ? <ActivityIndicator size="small" color="#0E7A5A" /> : null}
          </View>

          <View className="mt-2 gap-2.5">
            {routeQuote.estimates.map((option) => {
              const isSelected = selectedTier === option.tierId;
              const disabledSeats = seatsRequested > option.capacity;
              return (
                <Pressable
                  key={option.tierId}
                  disabled={disabledSeats}
                  onPress={() => setSelectedTier(option.tierId)}
                  className="rounded-xl border p-3.5"
                  style={{
                    borderColor: isSelected ? '#0E7A5A' : '#E2E8F0',
                    backgroundColor: isSelected ? '#F0FDF9' : '#FFFFFF',
                    opacity: disabledSeats ? 0.45 : 1,
                  }}>
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-3">
                      <View className="h-11 w-11 items-center justify-center rounded-xl bg-slate-100">
                        <Text className="text-xl">{option.icon}</Text>
                      </View>
                      <View>
                        <Text className="text-sm font-extrabold text-[#111827]">{option.name}</Text>
                        <Text className="text-xs text-slate-500">
                          {option.eta} away · {option.seats}
                        </Text>
                      </View>
                    </View>
                    <View className="items-end">
                      <Text className="text-base font-extrabold text-[#111827]">
                        ₹{option.fareInr}
                      </Text>
                      {option.poolEligible ? (
                        <Text className="text-[10px] font-extrabold text-[#0E7A5A]">
                          SHARED POOL READY
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <Text className="mt-2 text-[11px] leading-4 text-slate-600">
                    {disabledSeats
                      ? `Exceeds capacity (${option.capacity} seat max)`
                      : option.poolRuleSummary}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Driver Match Transparency */}
          {routeQuote.topDriverMatch ? (
            <View className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <Text className="text-[10px] font-extrabold uppercase tracking-wider text-[#0E7A5A]">
                Top Rural Cluster Driver Match · Score {routeQuote.topDriverMatch.totalScore}
              </Text>
              <Text className="mt-1 text-sm font-extrabold text-[#111827]">
                {routeQuote.topDriverMatch.driver.name} ({routeQuote.topDriverMatch.driver.vehicleNumber})
              </Text>
              <Text className="mt-0.5 text-xs text-slate-700">
                {routeQuote.topDriverMatch.explanation}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Footer */}
        <View className="border-t border-slate-200 bg-white px-5 py-3">
          <Pressable
            accessibilityRole="button"
            disabled={!selectedEstimate || seatsRequested > selectedEstimate.capacity}
            onPress={() => router.push('/(home)/book-ride')}
            className="items-center justify-center rounded-xl py-3.5"
            style={{ backgroundColor: '#0E7A5A' }}>
            <Text className="text-sm font-extrabold text-white">
              {t.continueToConfirm} · ₹{selectedEstimate?.fareInr ?? 0} ({selectedEstimate?.name ?? 'Ride'})
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
