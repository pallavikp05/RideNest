import { useAuth } from '@clerk/expo';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SavedRideRow } from '@/components/saved-ride-row';
import { getTranslations } from '@/constants/i18n';
import { useClerkToken } from '@/hooks/use-clerk-token';
import { RideNestApi } from '@/services/api';
import { useRideStore } from '@/store/ride-store';

export default function MyRidesScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const getToken = useClerkToken();

  const { hasHydratedClient, language, demoSession, userRole, rideHistory, setRideHistory } =
    useRideStore();
  const t = getTranslations(language);
  const isAuthenticated = Boolean(hasHydratedClient && (isSignedIn || demoSession));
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
      if (isAuthenticated && userRole !== 'driver') void loadHistory();
    }, [isAuthenticated, loadHistory, userRole])
  );

  if (!hasHydratedClient || (!isLoaded && !demoSession)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F8F5' }}>
        <ActivityIndicator size="large" color="#0E7A5A" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  if (userRole === 'driver') {
    return <Redirect href="/(home)/driver" />;
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: '#F6F8F5' }}>
      <View className="mx-auto w-full max-w-xl flex-1">
        <View className="flex-row items-center justify-between px-5 py-3">
          <Pressable
            accessibilityRole="button"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(home)/home'))}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white">
            <Text className="text-2xl font-bold text-[#111827]">‹</Text>
          </Pressable>
          <Text className="text-base font-extrabold text-[#111827]">{t.myRidesTab}</Text>
          <View className="w-10" />
        </View>

        <ScrollView contentContainerClassName="px-5 pb-8" showsVerticalScrollIndicator={false}>
          <Text className="mb-3 text-xs text-slate-500">
            RideNest trips ({persistenceMode === 'neon_postgres' ? 'Neon PostgreSQL' : 'Local Session Store'})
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
