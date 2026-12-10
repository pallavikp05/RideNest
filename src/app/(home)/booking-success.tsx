import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getRideOption, type PaymentMethod } from '@/constants/rides';

export default function BookingSuccessScreen() {
  const { ride: rideId, destination, payment, bookingType, hoursAhead } = useLocalSearchParams<{
    ride?: string;
    destination?: string;
    payment?: string;
    bookingType?: string;
    hoursAhead?: string;
  }>();
  const ride = getRideOption(typeof rideId === 'string' ? rideId : undefined);
  const place = typeof destination === 'string' ? destination.trim() : '';
  const paymentMethod: PaymentMethod | undefined =
    payment === 'card' || payment === 'cash' ? payment : undefined;

  if (!ride || !place || !paymentMethod) {
    return <Redirect href="/(home)/home" />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <View style={styles.successArtwork}>
          <View style={styles.artHalo} />
          <View style={styles.artCircle}>
            <View style={styles.checkMark} />
          </View>
          <View style={[styles.sparkle, styles.sparkleOne]} />
          <View style={[styles.sparkle, styles.sparkleTwo]} />
          <View style={[styles.sparkle, styles.sparkleThree]} />
        </View>
        <Text style={styles.eyebrow}>DEMO BOOKING REQUEST</Text>
        <Text style={styles.title}>Request saved</Text>
        <Text style={styles.subtitle}>Demo mode · no driver has been assigned and no payment was taken.</Text>

        <View style={styles.tripCard}>
          <View style={styles.driverRow}>
            <View style={styles.driverAvatar}>
              <Text style={styles.driverInitial}>J</Text>
            </View>
            <View style={styles.driverCopy}>
              <Text style={styles.driverLabel}>BOOKING STATUS</Text>
              <Text style={styles.driverName}>Awaiting driver match</Text>
            </View>
            <View style={styles.etaBadge}>
              <Text style={styles.etaText}>{bookingType === 'advance' ? `In ${hoursAhead ?? 2}h` : 'Instant'}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.tripRow}>
            <View style={styles.tripDot} />
            <Text style={styles.tripLabel}>Pickup</Text>
            <Text style={styles.tripValue}>Current location</Text>
          </View>
          <View style={styles.tripRow}>
            <View style={styles.tripSquare} />
            <Text style={styles.tripLabel}>Drop-off</Text>
            <Text style={styles.tripValue} numberOfLines={1}>{place}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>{ride.name} · {paymentMethod === 'cash' ? 'Pay driver if matched' : 'Payment pending'}</Text>
            <Text style={styles.receiptAmount}>{ride.price}</Text>
          </View>
        </View>
      </View>
      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/(home)/home')}
          style={({ pressed }) => [styles.homeButton, pressed && styles.pressed]}>
          <Text style={styles.homeButtonText}>Back to home</Text>
        </Pressable>
        <Text style={styles.footerCaption}>Thanks for riding with RideNest</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    backgroundColor: '#F7F9FC',
    paddingHorizontal: 22,
  },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    alignItems: 'center',
    paddingTop: 35,
  },
  successArtwork: {
    width: 148,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  artHalo: {
    position: 'absolute',
    width: 142,
    height: 142,
    borderRadius: 71,
    backgroundColor: '#E6F3FF',
  },
  artCircle: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 44,
    backgroundColor: '#0286FF',
    shadowColor: '#0286FF',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  checkMark: {
    width: 24,
    height: 13,
    borderLeftWidth: 4,
    borderBottomWidth: 4,
    borderColor: '#FFFFFF',
    transform: [{ rotate: '-45deg' }, { translateY: -2 }],
  },
  sparkle: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#64B5FF',
  },
  sparkleOne: {
    top: 17,
    right: 18,
  },
  sparkleTwo: {
    left: 11,
    top: 50,
    width: 6,
    height: 6,
  },
  sparkleThree: {
    right: 23,
    bottom: 14,
    width: 5,
    height: 5,
    backgroundColor: '#FFB36C',
  },
  eyebrow: {
    marginTop: 17,
    color: '#0286FF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.7,
  },
  title: {
    marginTop: 9,
    color: '#172B40',
    fontSize: 30,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -1,
    textAlign: 'center',
  },
  subtitle: {
    maxWidth: 285,
    marginTop: 9,
    color: '#8592A3',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  tripCard: {
    width: '100%',
    marginTop: 25,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
  },
  driverRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
  },
  driverAvatar: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#E9F4FF',
  },
  driverInitial: {
    color: '#0286FF',
    fontSize: 15,
    fontWeight: '800',
  },
  driverCopy: {
    flex: 1,
    marginLeft: 10,
  },
  driverLabel: {
    color: '#9AA6B5',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
  },
  driverName: {
    marginTop: 4,
    color: '#25394E',
    fontSize: 12,
    fontWeight: '700',
  },
  etaBadge: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#E8F8F1',
  },
  etaText: {
    color: '#24916B',
    fontSize: 10,
    fontWeight: '800',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
    backgroundColor: '#EDF1F5',
  },
  tripRow: {
    minHeight: 31,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tripDot: {
    width: 9,
    height: 9,
    marginHorizontal: 2,
    borderRadius: 5,
    borderWidth: 2.5,
    borderColor: '#0286FF',
  },
  tripSquare: {
    width: 8,
    height: 8,
    marginHorizontal: 2.5,
    borderRadius: 2,
    backgroundColor: '#FF9C5C',
  },
  tripLabel: {
    width: 61,
    marginLeft: 10,
    color: '#8B98A8',
    fontSize: 10,
  },
  tripValue: {
    flex: 1,
    color: '#2A3D52',
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'right',
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  receiptLabel: {
    color: '#7F8C9C',
    fontSize: 10,
  },
  receiptAmount: {
    color: '#24384D',
    fontSize: 13,
    fontWeight: '800',
  },
  footer: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingBottom: 14,
  },
  homeButton: {
    minHeight: 55,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#0286FF',
  },
  homeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  footerCaption: {
    marginTop: 12,
    color: '#9AA6B5',
    fontSize: 10,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
});
