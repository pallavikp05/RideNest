import { useAuth } from '@clerk/expo';
import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useRideStore } from '@/store/ride-store';
import { loadDemoSession } from '@/utils/portal-storage';

export default function HomeLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  const { demoSession } = useRideStore();
  const activeDemo = demoSession ?? loadDemoSession();
  const isAuthenticated = Boolean(isSignedIn || activeDemo);

  if (!isLoaded && !activeDemo) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#0286FF" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F9FC',
  },
});
