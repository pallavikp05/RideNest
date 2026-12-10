import { useAuth } from '@clerk/expo';
import { Redirect } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';

import { useRideStore } from '@/store/ride-store';
import { loadPortalRolePreference } from '@/utils/portal-storage';

export default function SSOCallbackScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const { intendedPortalRole, userRole } = useRideStore();

  if (isLoaded && isSignedIn) {
    const preferred = intendedPortalRole ?? loadPortalRolePreference() ?? userRole;
    return <Redirect href={preferred === 'driver' ? '/(home)/driver' : '/(home)/home'} />;
  }

  if (isLoaded && !isSignedIn) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <View className="flex-1 items-center justify-center bg-slate-50 px-6">
      <ActivityIndicator size="large" color="#0286FF" />
      <Text className="mt-4 text-sm font-semibold text-slate-700">
        Completing sign-in…
      </Text>
    </View>
  );
}
