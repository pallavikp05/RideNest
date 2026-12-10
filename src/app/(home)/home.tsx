import { useUser } from '@clerk/expo';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DeviceLocation } from '@/services/location';

import { RideMap } from '@/components/ride-map';
import { SavedRideRow } from '@/components/saved-ride-row';
import { useSavedRides } from '@/hooks/use-saved-rides';

export default function RideHomeScreen() {
  const { user } = useUser();
  const [destination, setDestination] = useState('');
  const [locationMessage, setLocationMessage] = useState('Location permission is optional. Using your saved pickup area.');
  const { rides, isLoading: isLoadingRides, error: ridesError } = useSavedRides(user?.id);

  const openRideSelection = (place = destination) => {
    const trimmedPlace = place.trim();
    if (!trimmedPlace) return;
    router.push({
      pathname: '/(home)/choose-rider',
      params: { destination: trimmedPlace },
    });
  };

  const firstName = user?.firstName?.trim();

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const permission = await DeviceLocation.requestForegroundPermissionsAsync();
        if (!active) return;
        if (!permission.granted) {
          setLocationMessage('Location unavailable. Add a pickup village when booking.');
          return;
        }
        const position = await DeviceLocation.getCurrentPositionAsync({ accuracy: DeviceLocation.Accuracy.Balanced });
        if (active) setLocationMessage(`Current location ready · ${position.coords.latitude.toFixed(3)}, ${position.coords.longitude.toFixed(3)}`);
      } catch {
        if (active) setLocationMessage('Could not read location. Add a pickup village when booking.');
      }
    })();
    return () => { active = false; };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back{firstName ? `, ${firstName}` : ''}</Text>
            <Text style={styles.headerTitle}>Where are you headed?</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => router.push('/profile')}
            style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}>
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>
                {(firstName?.[0] ?? user?.primaryEmailAddress?.emailAddress?.[0] ?? 'R').toUpperCase()}
              </Text>
            )}
          </Pressable>
        </View>

        <View style={styles.searchCard}>
          <View style={styles.tripLine}>
            <View style={styles.pickupMarker} />
            <View style={styles.tripConnector} />
            <View style={styles.destinationMarker} />
            <View style={styles.tripInputs}>
              <Text style={styles.pickupLabel}>PICKUP</Text>
              <Text style={styles.pickupValue}>Current location</Text>
              <View style={styles.searchDivider} />
              <Text style={styles.destinationLabel}>DESTINATION</Text>
              <TextInput
                accessibilityLabel="Destination"
                placeholder="Where to?"
                placeholderTextColor="#9AA6B5"
                value={destination}
                onChangeText={setDestination}
                returnKeyType="go"
                onSubmitEditing={() => openRideSelection()}
                style={styles.destinationInput}
              />
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={!destination.trim()}
            onPress={() => openRideSelection()}
            style={({ pressed }) => [
              styles.searchButton,
              !destination.trim() && styles.searchButtonDisabled,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.searchButtonText}>
              {destination.trim() ? 'Choose your ride' : 'Enter a destination'}
            </Text>
            <Text style={styles.searchArrow}>→</Text>
          </Pressable>
        </View>

        <View style={styles.mapHeader}>
          <View>
            <Text style={styles.sectionTitle}>Around you</Text>
            <Text style={styles.sectionCaption}>{locationMessage}</Text>
          </View>
          <View style={styles.etaBadge}>
            <View style={styles.etaDot} />
            <Text style={styles.etaText}>4 min away</Text>
          </View>
        </View>
        <RideMap />

        <View style={styles.ruralActions}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/(home)/driver' as never)} style={styles.ruralAction}>
            <Text style={styles.ruralActionMark}>↗</Text><View style={styles.ruralActionCopy}><Text style={styles.ruralActionTitle}>Driver mode</Text><Text style={styles.ruralActionDetail}>Requests, clusters and return earnings</Text></View><Text style={styles.actionArrow}>›</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/(home)/rural-demo' as never)} style={styles.ruralAction}>
            <Text style={styles.ruralActionMark}>↔</Text><View style={styles.ruralActionCopy}><Text style={styles.ruralActionTitle}>See the rural impact</Text><Text style={styles.ruralActionDetail}>Compare paid kilometres per trip</Text></View><Text style={styles.actionArrow}>›</Text>
          </Pressable>
        </View>

        <View style={styles.recentHeader}>
          <Text style={styles.sectionTitle}>Recent rides</Text>
        </View>
        <View style={styles.recentList}>
          {isLoadingRides ? (
            <Text style={styles.emptyState}>Loading your rides…</Text>
          ) : ridesError ? (
            <Text style={styles.ridesError}>{ridesError}</Text>
          ) : rides.length === 0 ? (
            <Text style={styles.emptyState}>No rides yet</Text>
          ) : (
            rides.slice(0, 3).map((ride) => <SavedRideRow key={ride.id} ride={ride} />)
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
  searchButtonDisabled: {
    backgroundColor: '#9CCFFF',
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  greeting: {
    color: '#77869A',
    fontSize: 13,
    fontWeight: '500',
  },
  headerTitle: {
    marginTop: 4,
    color: '#14283E',
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  avatar: {
    width: 43,
    height: 43,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: '#DCEEFF',
  },
  avatarText: {
    color: '#0286FF',
    fontSize: 16,
    fontWeight: '800',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },
  searchCard: {
    padding: 17,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    shadowColor: '#14283E',
    shadowOpacity: 0.05,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  tripLine: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  pickupMarker: {
    position: 'absolute',
    left: 5,
    top: 9,
    zIndex: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 3,
    borderColor: '#0286FF',
    backgroundColor: '#FFFFFF',
  },
  tripConnector: {
    position: 'absolute',
    left: 10,
    top: 23,
    width: 1,
    height: 42,
    borderLeftWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#B7C7D9',
  },
  destinationMarker: {
    position: 'absolute',
    left: 6,
    bottom: 9,
    zIndex: 1,
    width: 9,
    height: 9,
    borderRadius: 2,
    backgroundColor: '#FF9C5C',
  },
  tripInputs: {
    flex: 1,
    paddingLeft: 29,
  },
  pickupLabel: {
    color: '#A0ACBA',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  pickupValue: {
    marginTop: 4,
    color: '#22364C',
    fontSize: 14,
    fontWeight: '600',
  },
  searchDivider: {
    height: 1,
    marginVertical: 13,
    backgroundColor: '#EEF1F5',
  },
  destinationLabel: {
    color: '#A0ACBA',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  destinationInput: {
    minHeight: 28,
    padding: 0,
    marginTop: 3,
    color: '#22364C',
    fontSize: 15,
    fontWeight: '600',
  },
  searchButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 17,
    borderRadius: 15,
    backgroundColor: '#0286FF',
  },
  searchButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  searchArrow: {
    color: '#FFFFFF',
    fontSize: 18,
  },
  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 26,
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#162B41',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionCaption: {
    marginTop: 4,
    color: '#8592A3',
    fontSize: 12,
  },
  etaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: '#E9F8F2',
  },
  etaDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#26B982',
  },
  etaText: {
    color: '#288A69',
    fontSize: 10,
    fontWeight: '700',
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 25,
    marginBottom: 10,
  },
  recentList: {
    paddingHorizontal: 14,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
  },
  emptyState: {
    paddingVertical: 22,
    color: '#8996A5',
    fontSize: 13,
    textAlign: 'center',
  },
  ridesError: {
    paddingVertical: 18,
    color: '#C43C3C',
    fontSize: 12,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
  ruralActions: { gap: 9, marginTop: 13 },
  ruralAction: { minHeight: 68, flexDirection: 'row', alignItems: 'center', padding: 13, borderRadius: 17, backgroundColor: '#FFFFFF' },
  ruralActionMark: { width: 38, height: 38, textAlign: 'center', textAlignVertical: 'center', overflow: 'hidden', borderRadius: 13, backgroundColor: '#EAF4EC', color: '#28764A', fontSize: 20, fontWeight: '800' },
  ruralActionCopy: { flex: 1, marginLeft: 11 },
  ruralActionTitle: { color: '#233B2D', fontSize: 12, fontWeight: '800' },
  ruralActionDetail: { color: '#849087', fontSize: 10, marginTop: 4 },
  actionArrow: { color: '#92A096', fontSize: 22, paddingHorizontal: 5 },
});
