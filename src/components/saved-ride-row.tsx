import { Text, View } from 'react-native';

import type { RideRecord } from '@/server/db';

const STATUS_COLORS: Record<string, string> = {
  requested: 'bg-blue-50 text-blue-700',
  pooled: 'bg-emerald-50 text-emerald-700',
  accepted: 'bg-indigo-50 text-indigo-700',
  in_progress: 'bg-amber-50 text-amber-700',
  completed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-rose-50 text-rose-700',
};

export function SavedRideRow({ ride }: { ride: RideRecord }) {
  const formattedDate = new Date(ride.scheduledFor || ride.createdAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  const badgeClass = STATUS_COLORS[ride.rideStatus] ?? 'bg-slate-100 text-slate-700';

  return (
    <View className="border-b border-slate-100 py-3.5 last:border-b-0">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text className="text-sm font-extrabold text-slate-900" numberOfLines={1}>
            {ride.pickupLabel} → {ride.dropLabel}
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            {ride.rideTier.toUpperCase()} · {ride.distanceKm.toFixed(1)} km · {formattedDate}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-sm font-extrabold text-slate-900">₹{ride.fareInr}</Text>
          <Text className="mt-0.5 text-[11px] font-semibold uppercase text-slate-500">
            {ride.paymentMethod} · {ride.paymentStatus}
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
            <Text className="text-[10px] font-bold text-emerald-700">Shared Pool</Text>
          </View>
        ) : null}
        {ride.startOtp &&
        (ride.rideStatus === 'requested' ||
          ride.rideStatus === 'pooled' ||
          ride.rideStatus === 'accepted') ? (
          <View className="rounded-full bg-blue-600 px-2.5 py-0.5">
            <Text className="text-[10px] font-extrabold text-white">
              Start OTP: {ride.startOtp}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
