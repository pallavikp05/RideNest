import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RideMap } from '@/components/ride-map';
import { SosSafetyButton } from '@/components/sos-button';
import { getTranslations } from '@/constants/i18n';
import { SEED_DRIVER_OFFSETS } from '@/constants/rural';
import { useClerkToken } from '@/hooks/use-clerk-token';
import { RideNestApi } from '@/services/api';
import { useRideStore } from '@/store/ride-store';

const CANCEL_REASONS = [
  'Driver taking too long',
  'Change of plans',
  'Booked wrong pickup or drop',
  'Found another ride',
] as const;

export default function BookingSuccessScreen() {
  const getToken = useClerkToken();

  const { bookingId, session_id } = useLocalSearchParams<{
    bookingId?: string;
    session_id?: string;
  }>();

  const {
    language,
    activeBooking,
    nearbyDrivers,
    routeQuote,
    setActiveBooking,
    resetBookingDraft,
  } = useRideStore();
  const t = getTranslations(language);

  const [isVerifying, setIsVerifying] = useState(Boolean(session_id));
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [selectedCancelReason, setSelectedCancelReason] = useState<string>(CANCEL_REASONS[0]);
  const [customCancelReason, setCustomCancelReason] = useState('');

  const [ratingStars, setRatingStars] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState('');
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const [trackingProgress, setTrackingProgress] = useState(0.12);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resolvedBookingId =
    typeof bookingId === 'string' && bookingId.trim() ? bookingId : activeBooking?.id;

  useEffect(() => {
    if (!resolvedBookingId) return;

    let active = true;
    const syncLatest = async () => {
      try {
        const token = await getToken();
        if (typeof session_id === 'string' && session_id) {
          setIsVerifying(true);
          const verified = await RideNestApi.verifyStripePayment(
            token,
            resolvedBookingId,
            session_id
          );
          if (active && verified.booking) {
            setActiveBooking(verified.booking);
          }
        } else {
          const bookings = await RideNestApi.getBookings(token);
          const found = bookings.rides.find((r) => r.id === resolvedBookingId) ?? null;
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
    };

    void syncLatest();

    const pollTimer = setInterval(() => {
      void syncLatest();
    }, 5000);

    return () => {
      active = false;
      clearInterval(pollTimer);
    };
  }, [resolvedBookingId, session_id, getToken, setActiveBooking]);

  const booking = activeBooking;

  // Live moving driver animation along pickup -> drop when ride is in_progress
  useEffect(() => {
    if (booking?.rideStatus !== 'in_progress') return;
    const timer = setInterval(() => {
      setTrackingProgress((prev) => (prev >= 0.92 ? 0.15 : Number((prev + 0.07).toFixed(2))));
    }, 1100);
    return () => clearInterval(timer);
  }, [booking?.rideStatus]);

  const driverMarkers = useMemo(() => {
    if (nearbyDrivers.length >= 4) {
      return nearbyDrivers.map((d) => ({
        id: d.id,
        label: d.name,
        lat: d.currentLat,
        lng: d.currentLng,
        vehicleType: d.vehicleType,
      }));
    }
    const baseLat = booking?.pickupLat ?? 13.0072;
    const baseLng = booking?.pickupLng ?? 76.0962;
    return [
      { id: 'drv_ramesh', label: 'Ramesh Kumar', vehicleType: 'auto' },
      { id: 'drv_priya', label: 'Priya S', vehicleType: 'bike' },
      { id: 'drv_anil', label: 'Anil Gowda', vehicleType: 'car' },
      { id: 'drv_karthik', label: 'Karthik N.', vehicleType: 'car' },
    ].map((d) => {
      const off = SEED_DRIVER_OFFSETS[d.id] ?? { dLat: 0.008, dLng: 0.008 };
      return {
        id: d.id,
        label: d.label,
        lat: Number((baseLat + off.dLat).toFixed(5)),
        lng: Number((baseLng + off.dLng).toFixed(5)),
        vehicleType: d.vehicleType,
      };
    });
  }, [booking?.pickupLat, booking?.pickupLng, nearbyDrivers]);

  const movingCoords = useMemo(() => {
    if (!booking || booking.rideStatus !== 'in_progress') return null;
    const coords = routeQuote?.directions.coordinates;
    if (coords && coords.length > 2) {
      const idx = Math.min(coords.length - 1, Math.floor(trackingProgress * (coords.length - 1)));
      return { lat: coords[idx].latitude, lng: coords[idx].longitude };
    }
    const lat = booking.pickupLat + (booking.dropLat - booking.pickupLat) * trackingProgress;
    const lng = booking.pickupLng + (booking.dropLng - booking.pickupLng) * trackingProgress;
    return { lat, lng };
  }, [booking, routeQuote?.directions.coordinates, trackingProgress]);

  if (!bookingId && !activeBooking) {
    return <Redirect href="/(home)/home" />;
  }

  const handleConfirmCancel = async () => {
    if (!booking) return;
    setErrorMessage(null);
    setIsCancelling(true);
    try {
      const reason =
        customCancelReason.trim() || selectedCancelReason || 'Cancelled by rider';
      const token = await getToken();
      const res = await RideNestApi.cancelBooking(token, booking.id, reason);
      setActiveBooking(res.booking);
      setCancelModalVisible(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not cancel ride.');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleSubmitRating = async () => {
    if (!booking) return;
    setErrorMessage(null);
    setIsSubmittingRating(true);
    try {
      const token = await getToken();
      const res = await RideNestApi.rateBooking(token, booking.id, ratingStars, ratingComment);
      setActiveBooking(res.booking);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not submit rating.');
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const canCancel =
    booking &&
    (booking.rideStatus === 'requested' ||
      booking.rideStatus === 'pooled' ||
      booking.rideStatus === 'accepted');

  const driverTel = (booking?.driverPhone || '+91 98450 11223').replace(/\s+/g, '');

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: '#F6F8F5' }}>
      <ScrollView
        contentContainerClassName="mx-auto w-full max-w-lg px-5 pb-10 pt-4"
        showsVerticalScrollIndicator={false}>
        {/* Top SOS Header */}
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-extrabold uppercase tracking-wider text-[#0E7A5A]">
            RideNest Trip
          </Text>
          <SosSafetyButton
            lat={booking?.pickupLat}
            lng={booking?.pickupLng}
            bookingId={booking?.id}
          />
        </View>

        <View className="mt-3 items-center">
          <View
            className="h-16 w-16 items-center justify-center rounded-full"
            style={{
              backgroundColor: booking?.rideStatus === 'cancelled' ? '#DC2626' : '#0E7A5A',
            }}>
            <Text className="text-2xl font-extrabold text-white">
              {booking?.rideStatus === 'cancelled' ? '✕' : '✓'}
            </Text>
          </View>
          <Text className="mt-3 text-xs font-extrabold uppercase tracking-widest text-[#0E7A5A]">
            {booking?.isPooled ? 'Shared Rural Pool Booking' : 'RideNest Booking'}
          </Text>
          <Text className="mt-1 text-center text-2xl font-extrabold text-[#111827]">
            {isVerifying
              ? 'Verifying Stripe Payment…'
              : booking?.rideStatus === 'cancelled'
                ? t.rideCancelled
                : booking?.rideStatus === 'in_progress'
                  ? t.liveTracking
                  : booking?.rideStatus === 'completed'
                    ? 'Trip Completed'
                    : t.bookingConfirmed}
          </Text>
          <Text className="mt-1 text-center text-xs font-bold text-slate-500">
            Booking ID: {booking?.id ?? bookingId}
          </Text>
        </View>

        {booking ? (
          <View className="mt-4">
            <RideMap
              pickupLat={booking.pickupLat}
              pickupLng={booking.pickupLng}
              pickupLabel={booking.pickupLabel}
              dropLat={booking.dropLat}
              dropLng={booking.dropLng}
              dropLabel={booking.dropLabel}
              driverMarkers={driverMarkers}
              routeCoordinates={routeQuote?.directions.coordinates}
              distanceKm={booking.distanceKm}
              durationMin={booking.durationMin}
              movingDriverLat={movingCoords?.lat}
              movingDriverLng={movingCoords?.lng}
              movingDriverLabel={`${booking.driverName ?? 'Driver'} · En Route`}
            />
          </View>
        ) : null}

        {isVerifying ? (
          <View className="mt-5 items-center rounded-3xl border border-slate-200 bg-white p-6">
            <ActivityIndicator size="large" color="#0E7A5A" />
            <Text className="mt-3 text-xs text-slate-600">
              Checking payment status directly with Stripe on the server…
            </Text>
          </View>
        ) : booking ? (
          <View className="mt-5 rounded-3xl border border-slate-200 bg-white p-5">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Ride Status
                </Text>
                <Text className="mt-0.5 text-base font-extrabold uppercase text-[#111827]">
                  {booking.rideStatus.replace('_', ' ')}
                </Text>
              </View>
              <View className="rounded-full px-3 py-1" style={{ backgroundColor: '#E6F2EE' }}>
                <Text className="text-xs font-extrabold uppercase text-[#0E7A5A]">
                  {booking.paymentMethod === 'cash' ? 'Pay Cash' : booking.paymentMethod} ·{' '}
                  {booking.paymentStatus}
                </Text>
              </View>
            </View>

            <View className="my-3.5 h-px bg-slate-100" />

            <Text className="text-xs font-bold text-slate-500">Route</Text>
            <Text className="mt-0.5 text-sm font-extrabold text-[#111827]">
              {booking.pickupLabel} → {booking.dropLabel}
            </Text>
            <Text className="mt-1 text-xs text-slate-500">
              {booking.distanceKm.toFixed(1)} km · ~{booking.durationMin} min ·{' '}
              {booking.rideTier.toUpperCase()} ({booking.seatsRequested} seat)
            </Text>

            <View className="my-3.5 h-px bg-slate-100" />

            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1">
                <Text className="text-xs font-bold text-slate-500">Assigned Driver</Text>
                <Text className="mt-0.5 text-sm font-extrabold text-[#111827]">
                  {booking.driverName ?? 'Ramesh Kumar'}
                  {booking.vehicleNumber ? ` · ${booking.vehicleNumber}` : ''}
                </Text>
                <Text className="mt-0.5 text-xs text-[#0E7A5A]">
                  Score {booking.matchScore}: {booking.matchExplanation}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => void Linking.openURL(`tel:${driverTel}`)}
                className="rounded-xl px-3.5 py-2.5"
                style={{ backgroundColor: '#0E7A5A' }}>
                <Text className="text-xs font-extrabold text-white">{t.callDriver}</Text>
              </Pressable>
            </View>

            {booking.poolingExplanation ? (
              <View className="mt-3 rounded-2xl bg-emerald-50 p-3">
                <Text className="text-xs font-semibold text-emerald-900">
                  {booking.poolingExplanation}
                </Text>
              </View>
            ) : null}

            {/* Security: Mask Trip OTP on Rider Screen */}
            {booking.rideStatus === 'requested' ||
            booking.rideStatus === 'pooled' ||
            booking.rideStatus === 'accepted' ? (
              <View className="mt-3 flex-row items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                <View className="flex-1 pr-3">
                  <Text className="text-[11px] font-extrabold uppercase tracking-wider text-[#0E7A5A]">
                    Trip Start OTP
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-slate-700">
                    Protected on rider screen for safety · driver verifies on dispatch console
                  </Text>
                </View>
                <View className="rounded-xl px-3.5 py-2" style={{ backgroundColor: '#0E7A5A' }}>
                  <Text className="text-base font-extrabold tracking-widest text-white">
                    OTP: ****
                  </Text>
                </View>
              </View>
            ) : null}

            {booking.cancelReason ? (
              <View className="mt-3 rounded-2xl bg-rose-50 p-3">
                <Text className="text-xs font-bold text-rose-700">
                  Cancelled reason: {booking.cancelReason}
                </Text>
              </View>
            ) : null}

            <View className="mt-4 flex-row items-center justify-between border-t border-slate-100 pt-3">
              <Text className="text-xs font-bold text-slate-500">Server-verified fare</Text>
              <Text className="text-lg font-extrabold text-[#111827]">₹{booking.fareInr}</Text>
            </View>
          </View>
        ) : null}

        {/* Rate Driver after trip completed */}
        {booking?.rideStatus === 'completed' ? (
          <View className="mt-4 rounded-3xl border border-emerald-200 bg-white p-5">
            <Text className="text-sm font-extrabold text-[#111827]">{t.rateDriverTitle}</Text>
            {booking.rating ? (
              <View className="mt-2 rounded-2xl bg-emerald-50 p-3">
                <Text className="text-xs font-extrabold text-[#0E7A5A]">
                  Rated ★ {booking.rating}/5 for {booking.driverName ?? 'Driver'}
                </Text>
                {booking.ratingComment ? (
                  <Text className="mt-1 text-xs text-slate-700">{booking.ratingComment}</Text>
                ) : null}
              </View>
            ) : (
              <>
                <View className="mt-3 flex-row gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Pressable
                      key={star}
                      onPress={() => setRatingStars(star)}
                      className="h-10 w-10 items-center justify-center rounded-xl border"
                      style={{
                        borderColor: star <= ratingStars ? '#0E7A5A' : '#E2E8F0',
                        backgroundColor: star <= ratingStars ? '#E6F2EE' : '#FFFFFF',
                      }}>
                      <Text
                        className="text-lg font-extrabold"
                        style={{ color: star <= ratingStars ? '#0E7A5A' : '#94A3B8' }}>
                        ★
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={ratingComment}
                  onChangeText={setRatingComment}
                  placeholder="Share feedback on your rural trip (optional)"
                  placeholderTextColor="#94A3B8"
                  className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-[#111827]"
                />
                <Pressable
                  disabled={isSubmittingRating}
                  onPress={() => void handleSubmitRating()}
                  className="mt-3 items-center rounded-xl py-3"
                  style={{ backgroundColor: '#0E7A5A' }}>
                  <Text className="text-xs font-extrabold text-white">
                    {isSubmittingRating ? 'Submitting…' : t.submitRating}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        ) : null}

        {errorMessage ? (
          <View className="mt-4 rounded-2xl bg-rose-50 p-3">
            <Text className="text-xs font-semibold text-rose-700">{errorMessage}</Text>
          </View>
        ) : null}

        <View className="mt-5 gap-2.5">
          {canCancel ? (
            <Pressable
              disabled={isCancelling}
              onPress={() => setCancelModalVisible(true)}
              className="items-center justify-center rounded-xl border border-rose-200 bg-white py-3.5">
              <Text className="text-sm font-extrabold text-rose-600">{t.cancelRide}</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              resetBookingDraft();
              router.replace('/my-rides');
            }}
            className="items-center justify-center rounded-xl border border-slate-200 bg-white py-3.5">
            <Text className="text-sm font-extrabold text-[#111827]">{t.viewRideHistory}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              resetBookingDraft();
              router.replace('/(home)/home');
            }}
            className="items-center justify-center rounded-xl py-3.5"
            style={{ backgroundColor: '#0E7A5A' }}>
            <Text className="text-sm font-extrabold text-white">{t.backToHome}</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Cancel Ride with Reason Modal */}
      <Modal
        visible={cancelModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelModalVisible(false)}>
        <View className="flex-1 items-center justify-center bg-black/50 px-5">
          <View className="w-full max-w-sm rounded-3xl bg-white p-5">
            <Text className="text-base font-extrabold text-[#111827]">{t.cancelReasonPrompt}</Text>
            <View className="mt-3 gap-2">
              {CANCEL_REASONS.map((reason) => {
                const active = selectedCancelReason === reason;
                return (
                  <Pressable
                    key={reason}
                    onPress={() => setSelectedCancelReason(reason)}
                    className="rounded-xl border px-3 py-2.5"
                    style={{
                      borderColor: active ? '#0E7A5A' : '#E2E8F0',
                      backgroundColor: active ? '#F0FDF9' : '#FFFFFF',
                    }}>
                    <Text className="text-xs font-bold text-[#111827]">{reason}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={customCancelReason}
              onChangeText={setCustomCancelReason}
              placeholder="Other reason (optional)"
              placeholderTextColor="#94A3B8"
              className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#111827]"
            />
            <View className="mt-4 flex-row gap-2">
              <Pressable
                onPress={() => setCancelModalVisible(false)}
                className="flex-1 items-center rounded-xl border border-slate-200 py-3">
                <Text className="text-xs font-extrabold text-[#111827]">{t.close}</Text>
              </Pressable>
              <Pressable
                disabled={isCancelling}
                onPress={() => void handleConfirmCancel()}
                className="flex-1 items-center rounded-xl bg-rose-600 py-3">
                <Text className="text-xs font-extrabold text-white">
                  {isCancelling ? 'Cancelling…' : 'Confirm Cancel'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
