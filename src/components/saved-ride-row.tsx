import { Text, View } from 'react-native';

import type { RideRecord } from '@/server/db';

const STATUS_COLORS: Record<string, string> = {
  requested: 'bg-emerald-50 text-emerald-800',
  pooled: 'bg-emerald-50 text-emerald-800',
  accepted: 'bg-emerald-50 text-emerald-800',
  in_progress: 'bg-amber-50 text-amber-800',
  completed: 'bg-emerald-100 text-emerald-900',
  cancelled: 'bg-rose-50 text-rose-700',
};

export function SavedRideRow({ ride }: { ride: RideRecord }) {
  const formattedDate = new Date(ride.scheduledFor || ride.createdAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  const badgeClass = STATUS_COLORS[ride.rideStatus] ?? 'bg-slate-100 text-slate-700';

  return (
    <View className="border-b border-slate-100 py-3.5 last:border-b-0">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text className="text-[11px] font-bold text-[#0E7A5A]">{ride.id}</Text>
          <Text className="mt-0.5 text-sm font-extrabold text-[#111827]" numberOfLines={1}>
            {ride.pickupLabel} → {ride.dropLabel}
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            {ride.rideTier.toUpperCase()} · {ride.distanceKm.toFixed(1)} km · {formattedDate}
          </Text>
          {ride.driverName ? (
            <Text className="mt-0.5 text-xs font-semibold text-slate-700">
              Driver: {ride.driverName}
              {ride.vehicleNumber ? ` (${ride.vehicleNumber})` : ''}
            </Text>
          ) : null}
        </View>
        <View className="items-end">
          <Text className="text-sm font-extrabold text-[#111827]">₹{ride.fareInr}</Text>
          <Text className="mt-0.5 text-[11px] font-semibold uppercase text-slate-500">
            {ride.paymentMethod === 'cash' ? 'Pay Cash' : ride.paymentMethod} · {ride.paymentStatus}
          </Text>
        </View>
      </View>

      <View className="mt-2 flex-row flex-wrap items-center gap-1.5">
        <View className={`rounded-full px-2.5 py-0.5 ${badgeClass}`}>
          <Text className="text-[10px] font-bold uppercase">{ride.rideStatus.replace('_', ' ')}</Text>
        </View>
        <View className="rounded-full bg-slate-100 px-2.5 py-0.5">
          <Text className="text-[10px] font-semibold text-slate-700">
            {ride.bookingType === 'advance' ? `Advance (${ride.hoursAhead ?? 2}h)` : 'Instant'}
          </Text>
        </View>
        {ride.isPooled ? (
          <View className="rounded-full bg-emerald-50 px-2.5 py-0.5">
            <Text className="text-[10px] font-bold text-emerald-800">Shared Pool</Text>
          </View>
        ) : null}
        {ride.rating ? (
          <View className="rounded-full bg-amber-50 px-2.5 py-0.5">
            <Text className="text-[10px] font-bold text-amber-800">★ {ride.rating}/5</Text>
          </View>
        ) : null}
        {ride.cancelReason ? (
          <Text className="text-[11px] font-medium text-rose-600">
            Reason: {ride.cancelReason}
          </Text>
        ) : null}
        {ride.rideStatus === 'requested' ||
        ride.rideStatus === 'pooled' ||
        ride.rideStatus === 'accepted' ? (
          <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: '#0E7A5A' }}>
            <Text className="text-[10px] font-extrabold text-white">OTP: ****</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
