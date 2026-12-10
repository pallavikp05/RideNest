import { Redirect, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RideMap } from '@/components/ride-map';
import { useClerkToken } from '@/hooks/use-clerk-token';
import { RideNestApi } from '@/services/api';
import { useRideStore } from '@/store/ride-store';

export default function BookRideScreen() {
  const getToken = useClerkToken();

  const {
    pickup,
    destination,
    liveLocation,
    nearbyDrivers,
    routeQuote,
    selectedTier,
    seatsRequested,
    bookingType,
    hoursAhead,
    paymentMethod,
    serviceHealth,
    setPaymentMethod,
    setActiveBooking,
  } = useRideStore();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  if (!pickup || !destination || !routeQuote) {
    return <Redirect href="/(home)/home" />;
  }

  const estimate =
    routeQuote.estimates.find((e) => e.tierId === selectedTier) ?? routeQuote.estimates[0];
  const stripeAvailable = Boolean(serviceHealth?.services.stripeConfigured);
  const effectivePaymentMethod =
    !stripeAvailable && paymentMethod === 'stripe' ? 'cash' : paymentMethod;

  const handleConfirmAndPay = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const token = await getToken();
      const created = await RideNestApi.createBooking(token, {
        pickupLabel: pickup.label,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        dropLabel: destination.label,
        dropLat: destination.lat,
        dropLng: destination.lng,
        rideTier: selectedTier,
        seatsRequested,
        bookingType,
        hoursAhead: bookingType === 'advance' ? hoursAhead : undefined,
        paymentMethod: effectivePaymentMethod,
      });

      setActiveBooking(created.booking);

      if (effectivePaymentMethod === 'stripe') {
        const returnOrigin =
          Platform.OS === 'web' && typeof window !== 'undefined'
            ? window.location.origin
            : undefined;
        const checkout = await RideNestApi.createStripeCheckout(
          token,
          created.booking.id,
          returnOrigin
        );

        if (checkout.checkoutUrl) {
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.location.href = checkout.checkoutUrl;
            return;
          }
          await WebBrowser.openBrowserAsync(checkout.checkoutUrl);
        }
      }

      router.replace({
        pathname: '/(home)/booking-success',
        params: { bookingId: created.booking.id },
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not complete booking.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <View className="mx-auto w-full max-w-xl flex-1">
        <View className="flex-row items-center justify-between px-5 py-3">
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white">
            <Text className="text-2xl font-bold text-slate-700">‹</Text>
          </Pressable>
          <Text className="text-base font-extrabold text-slate-900">Confirm & Pay</Text>
          <View className="w-10" />
        </View>

        <ScrollView contentContainerClassName="px-5 pb-8" showsVerticalScrollIndicator={false}>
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

          {/* Trip summary */}
          <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                {bookingType === 'advance'
                  ? `Advance Booking (${hoursAhead}h ahead)`
                  : 'Instant Ride'}
              </Text>
              <Text className="text-xs font-bold text-emerald-700">
                {routeQuote.cluster.name}
              </Text>
            </View>
            <Text className="mt-2 text-sm font-extrabold text-slate-900">
              {pickup.label} → {destination.label}
            </Text>
            <Text className="mt-1 text-xs text-slate-500">
              {estimate.icon} {estimate.name} · {seatsRequested} seat(s) ·{' '}
              {routeQuote.directions.distanceKm.toFixed(1)} km · ~
              {routeQuote.directions.durationMin} min
            </Text>
            {estimate.poolEligible ? (
              <View className="mt-2.5 rounded-xl bg-emerald-50 p-2.5">
                <Text className="text-xs font-bold text-emerald-800">
                  Shared Ride Match Found — Price Unchanged (₹{estimate.fareInr})
                </Text>
                <Text className="mt-0.5 text-[11px] text-emerald-700">
                  {estimate.poolRuleSummary}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Payment selector */}
          <Text className="mt-5 text-sm font-extrabold text-slate-900">Payment Method</Text>
          <View className="mt-2 gap-2.5">
            <Pressable
              onPress={() => setPaymentMethod('stripe')}
              className={`rounded-2xl border p-4 ${
                paymentMethod === 'stripe'
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-200 bg-white'
              }`}>
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-extrabold text-slate-900">
                  Stripe Online Payment
                </Text>
                <Text className="text-xs font-bold text-blue-700">
                  {stripeAvailable ? 'Ready' : 'Key Required'}
                </Text>
              </View>
              <Text className="mt-1 text-xs text-slate-600">
                {stripeAvailable
                  ? 'Opens Stripe Checkout and verifies payment status on the server before marking paid.'
                  : 'STRIPE_SECRET_KEY is not configured on the server yet. Select Cash below to complete demo booking without a fake payment.'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setPaymentMethod('cash')}
              className={`rounded-2xl border p-4 ${
                effectivePaymentMethod === 'cash'
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-200 bg-white'
              }`}>
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-extrabold text-slate-900">
                  Pay Driver (Cash)
                </Text>
                <Text className="text-xs font-bold text-emerald-700">Available</Text>
              </View>
              <Text className="mt-1 text-xs text-slate-600">
                Saves the validated booking in the database with payment pending until trip completion.
              </Text>
            </Pressable>
          </View>

          {errorMessage ? (
            <View className="mt-3 rounded-2xl bg-rose-50 p-3">
              <Text className="text-xs font-semibold text-rose-700">{errorMessage}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View className="border-t border-slate-200 bg-white px-5 py-3">
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-slate-500">Server-verified fare</Text>
            <Text className="text-lg font-extrabold text-slate-900">₹{estimate.fareInr}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting || (effectivePaymentMethod === 'stripe' && !stripeAvailable)}
            onPress={() => void handleConfirmAndPay()}
            className={`items-center justify-center rounded-2xl py-3.5 ${
              isSubmitting || (effectivePaymentMethod === 'stripe' && !stripeAvailable)
                ? 'bg-blue-300'
                : 'bg-blue-600'
            }`}>
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="text-sm font-extrabold text-white">
                {paymentMethod === 'stripe'
                  ? stripeAvailable
                    ? `Pay ₹${estimate.fareInr} via Stripe`
                    : 'Stripe Key Not Configured (Choose Cash)'
                  : `Confirm Booking · ₹${estimate.fareInr}`}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
