import { useAuth, useUser } from '@clerk/expo';
import { Redirect, router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SavedRideRow } from '@/components/saved-ride-row';
import { useSavedRides } from '@/hooks/use-saved-rides';

export default function MyRidesScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { rides, isLoading, error } = useSavedRides(user?.id);

  if (!isLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#0286FF" />
      </View>
    );
  }

  if (!isSignedIn) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
          style={styles.backButton}>
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>My Rides</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>All your RideNest trips, in one place.</Text>
        <View style={styles.rideList}>
          {isLoading ? (
            <Text style={styles.message}>Loading your rides…</Text>
          ) : error ? (
            <Text style={styles.error}>{error}</Text>
          ) : rides.length === 0 ? (
            <Text style={styles.message}>No rides yet</Text>
          ) : (
            rides.map((ride) => <SavedRideRow key={ride.id} ride={ride} />)
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F9FC',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F9FC',
  },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 21,
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  backArrow: {
    marginTop: -4,
    color: '#263C52',
    fontSize: 30,
    lineHeight: 34,
  },
  headerTitle: {
    color: '#172B40',
    fontSize: 16,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 38,
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 21,
    paddingTop: 14,
  },
  intro: {
    marginBottom: 16,
    color: '#7F8D9D',
    fontSize: 13,
  },
  rideList: {
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  message: {
    paddingVertical: 24,
    color: '#8996A5',
    fontSize: 13,
    textAlign: 'center',
  },
  error: {
    paddingVertical: 20,
    color: '#C43C3C',
    fontSize: 12,
    textAlign: 'center',
  },
});
