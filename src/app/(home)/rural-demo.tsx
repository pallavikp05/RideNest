import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { comparePaidKm } from '@/constants/rural';
import { RideNestApi } from '@/services/api';

export default function RuralDemoScreen() {
  const [data, setData] = useState(() => comparePaidKm());

  useEffect(() => {
    void RideNestApi.getComparisonDemo()
      .then(setData)
      .catch(() => {
        // Keep initial empty formula state if request fails.
      });
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-[#F5F7F2]">
      <ScrollView
        contentContainerClassName="mx-auto w-full max-w-xl px-5 pb-12 pt-3"
        showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.back()}>
          <Text className="py-2 text-base font-bold text-emerald-900">‹ Back</Text>
        </Pressable>

        <Text className="mt-2 text-[11px] font-extrabold uppercase tracking-widest text-emerald-700">
          Evaluation · Live Booked Trips
        </Text>
        <Text className="mt-1 text-2xl font-extrabold text-emerald-950">
          Nearest-Driver vs RideNest Cluster Matching
        </Text>
        <Text className="mt-1 text-xs leading-5 text-slate-600">
          Compares paid kilometres per trip using the rides booked from the Rider Dashboard and return tasks completed in the Driver Dashboard.
        </Text>

        {/* Side-by-side comparison */}
        <View className="mt-5 flex-row items-center gap-2.5">
          <View className="flex-1 items-center rounded-3xl border border-slate-200 bg-white p-4">
            <Text className="text-center text-xs font-bold text-slate-500">
              1. Nearest-Driver
            </Text>
            <Text className="mt-2 text-2xl font-extrabold text-slate-900">
              {data.normal} km
            </Text>
            <Text className="mt-1 text-[11px] text-slate-500">paid km / trip</Text>
          </View>

          <Text className="text-xs font-extrabold text-slate-400">VS</Text>

          <View className="flex-1 items-center rounded-3xl bg-emerald-700 p-4">
            <Text className="text-center text-xs font-bold text-emerald-100">
              2. RideNest Cluster
            </Text>
            <Text className="mt-2 text-2xl font-extrabold text-white">{data.cluster} km</Text>
            <Text className="mt-1 text-[11px] text-emerald-100">paid km / trip</Text>
          </View>
        </View>

        <View className="mt-4 rounded-3xl border border-emerald-200 bg-white p-4">
          <Text className="text-sm font-extrabold text-emerald-950">
            Paid Kilometres Formula & Assumptions
          </Text>
          <Text className="mt-1.5 rounded-xl bg-slate-50 p-2.5 text-xs font-bold text-slate-800">
            {data.formula}
          </Text>
          {data.assumptions.map((assumption, idx) => (
            <Text key={idx} className="mt-1.5 text-xs leading-5 text-slate-600">
              • {assumption}
            </Text>
          ))}
          {data.hasLiveRides ? (
            <Text className="mt-3 text-sm font-extrabold text-emerald-700">
              Measured difference: +{data.deltaKm} paid km/trip (+{data.percentGain}%)
            </Text>
          ) : null}
        </View>

        <Text className="mt-6 text-base font-extrabold text-emerald-950">
          Booked Trip Breakdown
        </Text>
        {data.scenarios.length === 0 ? (
          <View className="mt-2 rounded-2xl border border-slate-200 bg-white p-4">
            <Text className="text-xs leading-5 text-slate-600">
              No rides have been booked yet. Create a ride on the Rider Home screen (and optionally complete its drop-off & return task in Driver Dashboard) to view the side-by-side calculation here.
            </Text>
          </View>
        ) : (
          <View className="mt-2 gap-2.5">
            {data.scenarios.map((row) => (
              <View
                key={row.id}
                className="rounded-2xl border border-slate-200 bg-white p-4">
                <Text className="text-sm font-extrabold text-slate-900">
                  {row.id}: {row.label}
                </Text>
                <Text className="mt-1 text-xs text-slate-600">
                  Outbound trip: {row.outboundKm} km · Return opportunity: {row.returnTaskType}
                </Text>
                <View className="mt-2 flex-row justify-between rounded-xl bg-slate-50 p-2.5">
                  <View>
                    <Text className="text-[10px] font-bold uppercase text-slate-400">
                      Nearest-Driver
                    </Text>
                    <Text className="text-xs font-extrabold text-slate-800">
                      {row.outboundKm + row.normalPaidReturnKm} paid km
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-[10px] font-bold uppercase text-emerald-700">
                      RideNest Cluster
                    </Text>
                    <Text className="text-xs font-extrabold text-emerald-800">
                      {row.outboundKm + row.clusterPaidReturnKm} paid km
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
