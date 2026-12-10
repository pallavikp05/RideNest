import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useClerkToken } from '@/hooks/use-clerk-token';
import { RideNestApi } from '@/services/api';
import { useRideStore } from '@/store/ride-store';

export default function BookingSuccessScreen() {
  const getToken = useClerkToken();

  const { bookingId, session_id } = useLocalSearchParams<{
    bookingId?: string;
    session_id?: string;
  }>();

  const { activeBooking, setActiveBooking, resetBookingDraft } = useRideStore();
  const [isVerifying, setIsVerifying] = useState(Boolean(session_id));
  const [isCancelling, setIsCancelling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const id = typeof bookingId === 'string' ? bookingId : activeBooking?.id;
    if (!id) return;

    let active = true;
    void (async () => {
      try {
        const token = await getToken();
        if (typeof session_id === 'string' && session_id) {
          setIsVerifying(true);
          const verified = await RideNestApi.verifyStripePayment(token, id, session_id);
          if (active && verified.booking) {
            setActiveBooking(verified.booking);
          }
        } else if (!activeBooking || activeBooking.id !== id) {
          const bookings = await RideNestApi.getBookings(token);
          const found = bookings.rides.find((r) => r.id === id) ?? null;
          if (active && found) setActiveBooking(found);
        }
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Could not verify booking status.'
          );
        }
      } finally {
        if (active) setIsVerifying(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [bookingId, session_id, activeBooking, getToken, setActiveBooking]);

  if (!bookingId && !activeBooking) {
    return <Redirect href="/(home)/home" />;
  }

  const booking = activeBooking;

  const handleCancel = async () => {
    if (!booking) return;
    setErrorMessage(null);
    setIsCancelling(true);
    try {
      const token = await getToken();
      const res = await RideNestApi.cancelBooking(token, booking.id);
      setActiveBooking(res.booking);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not cancel ride.');
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <ScrollView
        contentContainerClassName="mx-auto w-full max-w-lg px-5 py-8"
        showsVerticalScrollIndicator={false}>
        <View className="items-center">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-blue-600">
            <Text className="text-3xl font-extrabold text-white">
              {booking?.rideStatus === 'cancelled' ? '✕' : '✓'}
            </Text>
          </View>
          <Text className="mt-4 text-xs font-extrabold uppercase tracking-widest text-blue-600">
            {booking?.isPooled ? 'Shared Rural Pool Booking' : 'RideNest Booking'}
          </Text>
          <Text className="mt-1 text-center text-2xl font-extrabold text-slate-900">
            {isVerifying
              ? 'Verifying Stripe Payment…'
              : booking?.rideStatus === 'cancelled'
                ? 'Ride Cancelled'
                : 'Booking Confirmed'}
          </Text>
          <Text className="mt-1 text-center text-xs text-slate-500">
            Booking ID: {booking?.id ?? bookingId}
          </Text>
        </View>

        {isVerifying ? (
          <View className="mt-6 items-center rounded-3xl border border-slate-200 bg-white p-6">
            <ActivityIndicator size="large" color="#0286FF" />
            <Text className="mt-3 text-xs text-slate-600">
              Checking payment status directly with Stripe on the server…
            </Text>
          </View>
        ) : booking ? (
          <View className="mt-6 rounded-3xl border border-slate-200 bg-white p-5">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Ride Status
                </Text>
                <Text className="mt-0.5 text-base font-extrabold uppercase text-slate-900">
                  {booking.rideStatus.replace('_', ' ')}
                </Text>
              </View>
              <View className="rounded-full bg-emerald-50 px-3 py-1">
                <Text className="text-xs font-extrabold uppercase text-emerald-700">
                  {booking.paymentMethod} · {booking.paymentStatus}
                </Text>
              </View>
            </View>

            <View className="my-3.5 h-px bg-slate-100" />

            <Text className="text-xs font-bold text-slate-500">Route</Text>
            <Text className="mt-0.5 text-sm font-extrabold text-slate-900">
              {booking.pickupLabel} → {booking.dropLabel}
            </Text>
            <Text className="mt-1 text-xs text-slate-500">
              {booking.distanceKm.toFixed(1)} km · ~{booking.durationMin} min · {booking.rideTier.toUpperCase()} ({booking.seatsRequested} seat)
            </Text>

            <View className="my-3.5 h-px bg-slate-100" />

            <Text className="text-xs font-bold text-slate-500">Rural Cluster Match</Text>
            <Text className="mt-0.5 text-sm font-bold text-slate-900">
              {booking.driverName ?? 'Driver pending assignment'}
              {booking.vehicleNumber ? ` · ${booking.vehicleNumber}` : ''}
            </Text>
            <Text className="mt-0.5 text-xs text-emerald-700">
              Score {booking.matchScore}: {booking.matchExplanation}
            </Text>

            {booking.poolingExplanation ? (
              <View className="mt-3 rounded-2xl bg-emerald-50 p-3">
                <Text className="text-xs font-semibold text-emerald-800">
                  {booking.poolingExplanation}
                </Text>
              </View>
            ) : null}

            {booking.startOtp &&
            (booking.rideStatus === 'requested' ||
              booking.rideStatus === 'pooled' ||
              booking.rideStatus === 'accepted') ? (
              <View className="mt-3 flex-row items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3">
                <View className="flex-1 pr-3">
                  <Text className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                    Trip Start OTP
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-blue-800">
                    Share this 4-digit OTP with your driver to start the trip
                  </Text>
                </View>
                <View className="rounded-xl bg-blue-600 px-3.5 py-2">
                  <Text className="text-lg font-extrabold tracking-widest text-white">
                    {booking.startOtp}
                  </Text>
                </View>
              </View>
            ) : null}

            <View className="mt-4 flex-row items-center justify-between border-t border-slate-100 pt-3">
              <Text className="text-xs font-bold text-slate-500">Server-verified fare</Text>
              <Text className="text-lg font-extrabold text-slate-900">₹{booking.fareInr}</Text>
            </View>
          </View>
        ) : null}

        {errorMessage ? (
          <View className="mt-4 rounded-2xl bg-rose-50 p-3">
            <Text className="text-xs font-semibold text-rose-700">{errorMessage}</Text>
          </View>
        ) : null}

        <View className="mt-6 gap-2.5">
          {booking &&
          (booking.rideStatus === 'requested' ||
            booking.rideStatus === 'pooled' ||
            booking.rideStatus === 'accepted') ? (
            <Pressable
              disabled={isCancelling}
              onPress={() => void handleCancel()}
              className="items-center justify-center rounded-2xl border border-rose-200 bg-white py-3.5">
              <Text className="text-sm font-extrabold text-rose-600">
                {isCancelling ? 'Cancelling…' : 'Cancel Ride'}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              resetBookingDraft();
              router.replace('/my-rides');
            }}
            className="items-center justify-center rounded-2xl border border-slate-200 bg-white py-3.5">
            <Text className="text-sm font-extrabold text-slate-800">View Ride History</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              resetBookingDraft();
              router.replace('/(home)/home');
            }}
            className="items-center justify-center rounded-2xl bg-blue-600 py-3.5">
            <Text className="text-sm font-extrabold text-white">Back to Home</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
