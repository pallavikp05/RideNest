import { useAuth } from '@clerk/expo';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SavedRideRow } from '@/components/saved-ride-row';
import { useClerkToken } from '@/hooks/use-clerk-token';
import { RideNestApi } from '@/services/api';
import { useRideStore } from '@/store/ride-store';
import { loadDemoSession } from '@/utils/portal-storage';

export default function MyRidesScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const getToken = useClerkToken();

  const { demoSession, rideHistory, setRideHistory } = useRideStore();
  const activeDemo = demoSession ?? loadDemoSession();
  const isAuthenticated = Boolean(isSignedIn || activeDemo);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persistenceMode, setPersistenceMode] = useState<string>('');

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await RideNestApi.getBookings(token);
      setRideHistory(res.rides);
      setPersistenceMode(res.persistenceMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load rides.');
    } finally {
      setIsLoading(false);
    }
  }, [getToken, setRideHistory]);

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) void loadHistory();
    }, [isAuthenticated, loadHistory])
  );

  if (!isLoaded && !activeDemo) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator size="large" color="#0286FF" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <View className="mx-auto w-full max-w-xl flex-1">
        <View className="flex-row items-center justify-between px-5 py-3">
          <Pressable
            accessibilityRole="button"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(home)/home'))}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white">
            <Text className="text-2xl font-bold text-slate-700">‹</Text>
          </Pressable>
          <Text className="text-base font-extrabold text-slate-900">Ride History</Text>
          <View className="w-10" />
        </View>

        <ScrollView contentContainerClassName="px-5 pb-8" showsVerticalScrollIndicator={false}>
          <Text className="mb-3 text-xs text-slate-500">
            Persisted trips ({persistenceMode === 'neon_postgres' ? 'Neon PostgreSQL' : 'Dev Fallback Store'})
          </Text>

          <View className="rounded-3xl border border-slate-200 bg-white px-4 py-1">
            {isLoading ? (
              <Text className="py-6 text-center text-xs text-slate-500">Loading your rides…</Text>
            ) : error ? (
              <Text className="py-6 text-center text-xs text-rose-600">{error}</Text>
            ) : rideHistory.length === 0 ? (
              <Text className="py-6 text-center text-xs text-slate-500">
                No rides yet. Book your first ride from Home.
              </Text>
            ) : (
              rideHistory.map((ride) => <SavedRideRow key={ride.id} ride={ride} />)
            )}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
