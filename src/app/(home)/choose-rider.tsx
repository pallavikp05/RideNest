import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RIDE_OPTIONS } from '@/constants/rides';

export default function ChooseRiderScreen() {
  const { destination } = useLocalSearchParams<{ destination?: string }>();
  const [selectedRide, setSelectedRide] = useState<string>('nest');
  const [bookingType, setBookingType] = useState<'instant' | 'advance'>('instant');
  const [hoursAhead, setHoursAhead] = useState(2);
  const place = typeof destination === 'string' ? destination.trim() : '';

  if (!place) {
    return <Redirect href="/(home)/home" />;
  }

  const selected = RIDE_OPTIONS.find((ride) => ride.id === selectedRide);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={styles.backButton}>
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Choose your ride</Text>
          <Text style={styles.headerSubtitle}>A great ride is close by</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.destinationCard}>
        <View style={styles.routeIcon}>
          <View style={styles.originDot} />
          <View style={styles.routeDashes} />
          <View style={styles.destSquare} />
        </View>
        <View style={styles.destinationCopy}>
          <Text style={styles.destinationLabel}>YOUR DESTINATION</Text>
          <Text style={styles.destinationName} numberOfLines={1}>{place}</Text>
          <Text style={styles.destinationAddress}>From current location · 2.4 mi</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.destinationEdit}>
          <Text style={styles.destinationEditText}>EDIT</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionHeading}>Ride options</Text>
        <Text style={styles.sectionDescription}>Pick the ride that feels right</Text>

        <View style={styles.bookingChoices}>
          {(['instant', 'advance'] as const).map((type) => <Pressable key={type} onPress={() => setBookingType(type)} style={[styles.bookingChoice, bookingType === type && styles.bookingChoiceActive]}>
            <Text style={[styles.bookingChoiceTitle, bookingType === type && styles.bookingChoiceTitleActive]}>{type === 'instant' ? 'Ride now' : 'Book ahead'}</Text>
            <Text style={styles.bookingChoiceDetail}>{type === 'instant' ? 'Find an available driver' : 'Choose 2–24 hours ahead'}</Text>
          </Pressable>)}
        </View>
        {bookingType === 'advance' ? <View style={styles.timeCard}><Text style={styles.sectionDescription}>Pickup in how many hours?</Text><View style={styles.hoursRow}>{[2, 4, 8, 12, 24].map((hours) => <Pressable key={hours} onPress={() => setHoursAhead(hours)} style={[styles.hourPill, hoursAhead === hours && styles.hourPillActive]}><Text style={[styles.hourText, hoursAhead === hours && styles.hourTextActive]}>{hours}h</Text></Pressable>)}</View><Text style={styles.poolNote}>We’ll check for a compatible shared ride in your village cluster. Pooling does not add to your fare.</Text></View> : null}

        {RIDE_OPTIONS.map((ride) => {
          const isSelected = selectedRide === ride.id;
          return (
            <Pressable
              key={ride.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelectedRide(ride.id)}
              style={({ pressed }) => [
                styles.rideCard,
                isSelected && styles.selectedRideCard,
                pressed && styles.pressed,
              ]}>
              <View style={[styles.rideMark, isSelected && styles.selectedRideMark]}>
                <Text style={[styles.rideMarkText, isSelected && styles.selectedRideMarkText]}>
                  {ride.mark}
                </Text>
              </View>
              <View style={styles.rideCopy}>
                <View style={styles.rideNameRow}>
                  <Text style={styles.rideName}>{ride.name}</Text>
                  {ride.id === 'nest' ? (
                    <View style={styles.popularPill}>
                      <Text style={styles.popularText}>POPULAR</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.rideSubtitle}>{ride.subtitle}</Text>
                <View style={styles.rideMeta}>
                  <Text style={styles.rideMetaText}>{ride.eta} away</Text>
                  <View style={styles.metaDot} />
                  <Text style={styles.rideMetaText}>{ride.seats}</Text>
                </View>
              </View>
              <View style={styles.priceColumn}>
                <Text style={styles.ridePrice}>{ride.price}</Text>
                <View style={[styles.radio, isSelected && styles.radioSelected]}>
                  {isSelected ? <View style={styles.radioDot} /> : null}
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          disabled={!selected}
          onPress={() => {
            if (!selected) return;
            router.push({
              pathname: '/(home)/book-ride',
              params: { ride: selected.id, destination: place, bookingType, hoursAhead: String(hoursAhead) },
            });
          }}
          style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}>
          <Text style={styles.continueButtonText}>Continue</Text>
          <Text style={styles.continueArrow}>→</Text>
        </Pressable>
        <Text style={styles.footerNote}>No charge until your ride is confirmed</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F9FC',
  },
  header: {
    minHeight: 65,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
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
  headerCopy: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#172B40',
    fontSize: 16,
    fontWeight: '800',
  },
  headerSubtitle: {
    marginTop: 3,
    color: '#8995A4',
    fontSize: 11,
  },
  headerSpacer: {
    width: 38,
  },
  destinationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 13,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  routeIcon: {
    width: 22,
    height: 39,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginRight: 13,
  },
  originDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 3,
    borderColor: '#0286FF',
  },
  routeDashes: {
    height: 13,
    borderLeftWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#AAB8C8',
  },
  destSquare: {
    width: 9,
    height: 9,
    borderRadius: 2,
    backgroundColor: '#FF9C5C',
  },
  destinationCopy: {
    flex: 1,
  },
  destinationLabel: {
    color: '#A0ACBA',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  destinationName: {
    marginTop: 3,
    color: '#26394E',
    fontSize: 14,
    fontWeight: '700',
  },
  destinationAddress: {
    marginTop: 3,
    color: '#8A96A5',
    fontSize: 10,
  },
  destinationEdit: {
    padding: 7,
  },
  destinationEditText: {
    color: '#0286FF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  listContent: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 26,
    paddingBottom: 14,
  },
  sectionHeading: {
    color: '#172B40',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  sectionDescription: {
    marginTop: 5,
    marginBottom: 17,
    color: '#8794A4',
    fontSize: 12,
  },
  rideCard: {
    minHeight: 105,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#EDF1F5',
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  selectedRideCard: {
    borderWidth: 1.5,
    borderColor: '#0286FF',
    backgroundColor: '#F9FCFF',
  },
  rideMark: {
    width: 47,
    height: 47,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#F0F4F8',
  },
  selectedRideMark: {
    backgroundColor: '#E6F3FF',
  },
  rideMarkText: {
    color: '#6E7F91',
    fontSize: 19,
    fontWeight: '800',
  },
  selectedRideMarkText: {
    color: '#0286FF',
  },
  rideCopy: {
    flex: 1,
    marginLeft: 12,
  },
  rideNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  rideName: {
    color: '#21364B',
    fontSize: 14,
    fontWeight: '800',
  },
  popularPill: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#E8F4FF',
  },
  popularText: {
    color: '#0286FF',
    fontSize: 7,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  rideSubtitle: {
    marginTop: 4,
    color: '#8A96A5',
    fontSize: 10,
  },
  rideMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 9,
  },
  rideMetaText: {
    color: '#738194',
    fontSize: 9,
    fontWeight: '600',
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#A5B0BD',
  },
  priceColumn: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minHeight: 54,
  },
  ridePrice: {
    color: '#21364B',
    fontSize: 13,
    fontWeight: '800',
  },
  radio: {
    width: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#CDD6E0',
    borderRadius: 9,
  },
  radioSelected: {
    borderColor: '#0286FF',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0286FF',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#F7F9FC',
  },
  continueButton: {
    minHeight: 55,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 17,
    backgroundColor: '#0286FF',
  },
  continueButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  continueArrow: {
    color: '#FFFFFF',
    fontSize: 19,
  },
  footerNote: {
    marginTop: 9,
    color: '#98A4B2',
    fontSize: 10,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
  bookingChoices: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  bookingChoice: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8EDF2' },
  bookingChoiceActive: { borderColor: '#28764A', backgroundColor: '#F0F8F1' },
  bookingChoiceTitle: { color: '#596A5E', fontWeight: '800', fontSize: 12 },
  bookingChoiceTitleActive: { color: '#28764A' },
  bookingChoiceDetail: { color: '#87938A', fontSize: 9, marginTop: 5 },
  timeCard: { backgroundColor: '#FFFFFF', padding: 13, borderRadius: 15, marginBottom: 14 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 5 },
  hourPill: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, backgroundColor: '#F2F5F2' },
  hourPillActive: { backgroundColor: '#28764A' },
  hourText: { color: '#66736A', fontSize: 11, fontWeight: '700' },
  hourTextActive: { color: '#FFFFFF' },
  poolNote: { marginTop: 10, color: '#718075', fontSize: 10, lineHeight: 15 },
});
