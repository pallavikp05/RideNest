import { useAuth } from '@clerk/expo';
import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useRideStore } from '@/store/ride-store';

export default function AuthRoutesLayout() {
  const { isSignedIn, isLoaded } = useAuth();
  const theme = useTheme();
  const { hasHydratedClient, demoSession, intendedPortalRole, userRole } = useRideStore();

  if (!hasHydratedClient || (!isLoaded && !demoSession)) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: theme.background,
        }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (isSignedIn || demoSession) {
    const preferred = intendedPortalRole ?? demoSession?.role ?? userRole;
    return <Redirect href={preferred === 'driver' ? '/(home)/driver' : '/(home)/home'} />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
