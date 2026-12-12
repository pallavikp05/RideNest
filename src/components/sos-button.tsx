import { useState } from 'react';
import { Linking, Modal, Pressable, Text, View } from 'react-native';

import { getTranslations } from '@/constants/i18n';
import { useRideStore } from '@/store/ride-store';

export function SosSafetyButton({
  lat,
  lng,
  bookingId,
}: {
  lat?: number;
  lng?: number;
  bookingId?: string;
}) {
  const language = useRideStore((s) => s.language);
  const t = getTranslations(language);
  const [open, setOpen] = useState(false);

  const coordText =
    lat !== undefined && lng !== undefined
      ? `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      : 'GPS coordinates pending';

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="SOS Emergency Safety"
        onPress={() => setOpen(true)}
        className="items-center justify-center rounded-xl bg-rose-600 px-3 py-2">
        <Text className="text-xs font-extrabold tracking-wide text-white">{t.sos}</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 items-center justify-center bg-black/50 px-5">
          <View className="w-full max-w-sm rounded-3xl bg-white p-5">
            <Text className="text-xs font-extrabold uppercase tracking-wider text-rose-600">
              RideNest Safety
            </Text>
            <Text className="mt-1 text-lg font-extrabold text-[#111827]">{t.sosTitle}</Text>
            <Text className="mt-1.5 text-xs leading-5 text-slate-600">{t.sosSubtitle}</Text>

            <View className="mt-3 rounded-xl bg-[#F6F8F5] p-3">
              <Text className="text-[11px] font-bold text-slate-500">Live Coordinates</Text>
              <Text className="mt-0.5 text-xs font-extrabold text-[#111827]">{coordText}</Text>
              {bookingId ? (
                <Text className="mt-1 text-[11px] font-semibold text-[#0E7A5A]">
                  Trip ID: {bookingId}
                </Text>
              ) : null}
            </View>

            <View className="mt-4 gap-2">
              <Pressable
                onPress={() => void Linking.openURL('tel:112')}
                className="items-center rounded-xl bg-rose-600 py-3">
                <Text className="text-xs font-extrabold text-white">Call National Emergency (112)</Text>
              </Pressable>
              <Pressable
                onPress={() => void Linking.openURL('tel:100')}
                className="items-center rounded-xl border border-rose-200 bg-rose-50 py-3">
                <Text className="text-xs font-extrabold text-rose-700">Call Police Helpline (100)</Text>
              </Pressable>
              <Pressable
                onPress={() => setOpen(false)}
                className="items-center rounded-xl border border-slate-200 bg-white py-3">
                <Text className="text-xs font-extrabold text-[#111827]">{t.close}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
