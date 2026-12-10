import { useUser } from '@clerk/expo';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getRideOption, type PaymentMethod } from '@/constants/rides';
import { saveRide } from '@/storage/ride-storage';

export default function BookRideScreen() {
  const { user } = useUser();
  const { ride: rideId, destination, bookingType, hoursAhead } = useLocalSearchParams<{
    ride?: string;
    destination?: string;
    bookingType?: string;
    hoursAhead?: string;
  }>();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const ride = getRideOption(typeof rideId === 'string' ? rideId : undefined);
  const place = typeof destination === 'string' ? destination.trim() : '';

  if (!ride || !place) {
    return <Redirect href="/(home)/home" />;
  }

  const handlePayment = async () => {
    if (!user?.id) {
      setBookingError('Your account is not ready. Please try again.');
      return;
    }

    setBookingError(null);
    setIsBooking(true);
    const pickup = new Date();
    if (bookingType === 'advance') pickup.setHours(pickup.getHours() + Math.max(2, Math.min(24, Number(hoursAhead) || 2)));
    const bookingDate = pickup.toISOString();
    const driver = 'Driver assignment pending';

    try {
      await saveRide(user.id, {
        id: `${Date.now()}-${ride.id}`,
        from: 'Current location',
        to: place,
        driver,
        price: ride.price,
        date: bookingDate,
        rideName: ride.name,
        paymentMethod,
      });
      router.replace({
        pathname: '/(home)/booking-success',
        params: {
          ride: ride.id,
          destination: place,
          payment: paymentMethod,
          bookingType: bookingType === 'advance' ? 'advance' : 'instant',
          hoursAhead: String(Math.max(2, Math.min(24, Number(hoursAhead) || 2))),
        },
      });
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'Could not save your ride.');
      setIsBooking(false);
    }
  };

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
        <Text style={styles.headerTitle}>Confirm your ride</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.mapCard}>
          <View style={styles.mapPark} />
          <View style={styles.mapRoad} />
          <View style={styles.mapRoute} />
          <View style={styles.mapStart} />
          <View style={styles.mapEnd} />
          <View style={styles.mapDistance}>
              <Text style={styles.mapDistanceText}>Estimated route · demo</Text>
          </View>
        </View>

        <View style={styles.routeCard}>
          <View style={styles.routeTrack}>
            <View style={styles.originDot} />
            <View style={styles.routeDashes} />
            <View style={styles.destSquare} />
          </View>
          <View style={styles.routeDetails}>
            <View style={styles.routeRow}>
              <View style={styles.routeCopy}>
                <Text style={styles.routeLabel}>PICKUP</Text>
                <Text style={styles.routePlace}>Current location</Text>
              </View>
              <Text style={styles.routeTime}>{bookingType === 'advance' ? `In ${hoursAhead ?? 2}h` : 'Now'}</Text>
            </View>
            <View style={styles.routeDivider} />
            <View style={styles.routeRow}>
              <View style={styles.routeCopy}>
                <Text style={styles.routeLabel}>DROP-OFF</Text>
                <Text style={styles.routePlace} numberOfLines={1}>{place}</Text>
              </View>
              <Text style={styles.routeTime}>Google route needed</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Your ride</Text>
        <View style={styles.rideCard}>
          <View style={styles.rideIcon}>
            <Text style={styles.rideIconText}>{ride.mark}</Text>
          </View>
          <View style={styles.rideDetails}>
            <Text style={styles.rideName}>{ride.name}</Text>
            <Text style={styles.rideDescription}>{ride.eta} away · {ride.seats}</Text>
          </View>
          <Text style={styles.ridePrice}>{ride.price}</Text>
        </View>

        <View style={styles.paymentHeader}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <Text style={styles.secureLabel}>SECURE</Text>
        </View>
        <View style={styles.paymentList}>
          <PaymentRow selected={false} mark="V" title="Online card payment" detail="Stripe is not configured · no charge will be made" onPress={() => setBookingError('Online payments are unavailable until the Stripe server is configured.')} />
          <View style={styles.paymentDivider} />
          <PaymentRow
            selected={paymentMethod === 'cash'}
            mark="$"
            title="Cash"
            detail="Pay your driver"
            onPress={() => setPaymentMethod('cash')}
          />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        {bookingError ? <Text style={styles.bookingError}>{bookingError}</Text> : null}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Estimated fare · payable to driver</Text>
          <Text style={styles.totalValue}>{ride.price}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={isBooking}
          onPress={handlePayment}
          style={({ pressed }) => [
            styles.payButton,
            isBooking && styles.payButtonDisabled,
            pressed && styles.pressed,
          ]}>
          <Text style={styles.payButtonText}>{isBooking ? 'Saving request…' : `Request ride · ${ride.price}`}</Text>
          <Text style={styles.payArrow}>→</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function PaymentRow({
  selected,
  mark,
  title,
  detail,
  onPress,
}: {
  selected: boolean;
  mark: string;
  title: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.paymentRow, pressed && styles.pressed]}>
      <View style={[styles.paymentMark, selected && styles.selectedPaymentMark]}>
        <Text style={[styles.paymentMarkText, selected && styles.selectedPaymentMarkText]}>
          {mark}
        </Text>
      </View>
      <View style={styles.paymentCopy}>
        <Text style={styles.paymentTitle}>{title}</Text>
        <Text style={styles.paymentDetail}>{detail}</Text>
      </View>
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F9FC',
  },
  header: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  headerTitle: {
    color: '#172B40',
    fontSize: 15,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 38,
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  mapCard: {
    height: 145,
    overflow: 'hidden',
    borderRadius: 21,
    backgroundColor: '#E7F1E9',
    position: 'relative',
  },
  mapPark: {
    position: 'absolute',
    right: -18,
    top: -24,
    width: 125,
    height: 100,
    borderRadius: 34,
    backgroundColor: '#D5E9D9',
  },
  mapRoad: {
    position: 'absolute',
    top: 65,
    left: -20,
    width: '120%',
    height: 25,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '-13deg' }],
  },
  mapRoute: {
    position: 'absolute',
    top: 39,
    left: '34%',
    width: '28%',
    height: 53,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    borderColor: '#0286FF',
    borderBottomLeftRadius: 20,
    transform: [{ rotate: '18deg' }],
  },
  mapStart: {
    position: 'absolute',
    left: '31%',
    bottom: 39,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: '#0286FF',
    backgroundColor: '#FFFFFF',
  },
  mapEnd: {
    position: 'absolute',
    top: 27,
    right: '32%',
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: '#FF9455',
    backgroundColor: '#FFFFFF',
  },
  mapDistance: {
    position: 'absolute',
    right: 12,
    bottom: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
  },
  mapDistanceText: {
    color: '#506276',
    fontSize: 9,
    fontWeight: '700',
  },
  routeCard: {
    flexDirection: 'row',
    marginTop: 14,
    padding: 15,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
  },
  routeTrack: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginRight: 11,
    paddingVertical: 3,
  },
  originDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 3,
    borderColor: '#0286FF',
  },
  routeDashes: {
    height: 23,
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
  routeDetails: {
    flex: 1,
  },
  routeRow: {
    minHeight: 35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routeCopy: {
    flex: 1,
    paddingRight: 12,
  },
  routeLabel: {
    color: '#9BA7B5',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
  },
  routePlace: {
    marginTop: 3,
    color: '#2A3E53',
    fontSize: 12,
    fontWeight: '700',
  },
  routeTime: {
    color: '#7D8B9B',
    fontSize: 10,
    fontWeight: '600',
  },
  routeDivider: {
    height: 1,
    marginVertical: 6,
    backgroundColor: '#EEF1F5',
  },
  sectionTitle: {
    color: '#172B40',
    fontSize: 15,
    fontWeight: '800',
  },
  rideCard: {
    minHeight: 69,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 9,
    paddingHorizontal: 13,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
  },
  rideIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#EAF5FF',
  },
  rideIconText: {
    color: '#0286FF',
    fontSize: 16,
    fontWeight: '800',
  },
  rideDetails: {
    flex: 1,
    marginLeft: 11,
  },
  rideName: {
    color: '#24384D',
    fontSize: 12,
    fontWeight: '800',
  },
  rideDescription: {
    marginTop: 4,
    color: '#8995A4',
    fontSize: 10,
  },
  ridePrice: {
    color: '#26394D',
    fontSize: 13,
    fontWeight: '800',
  },
  paymentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 21,
    marginBottom: 9,
  },
  secureLabel: {
    color: '#35A77F',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
  },
  paymentList: {
    paddingHorizontal: 13,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
  },
  paymentRow: {
    minHeight: 61,
    flexDirection: 'row',
    alignItems: 'center',
  },
  paymentMark: {
    width: 35,
    height: 35,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: '#F0F3F7',
  },
  selectedPaymentMark: {
    backgroundColor: '#EAF5FF',
  },
  paymentMarkText: {
    color: '#6F7F90',
    fontSize: 12,
    fontWeight: '800',
  },
  selectedPaymentMarkText: {
    color: '#0286FF',
  },
  paymentCopy: {
    flex: 1,
    marginLeft: 10,
  },
  paymentTitle: {
    color: '#26394D',
    fontSize: 11,
    fontWeight: '700',
  },
  paymentDetail: {
    marginTop: 3,
    color: '#929EAC',
    fontSize: 9,
  },
  paymentDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#EDF1F5',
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
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: '#F7F9FC',
  },
  bookingError: {
    marginBottom: 9,
    color: '#C43C3C',
    fontSize: 11,
    textAlign: 'center',
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  totalLabel: {
    color: '#788699',
    fontSize: 12,
    fontWeight: '600',
  },
  totalValue: {
    color: '#172B40',
    fontSize: 16,
    fontWeight: '800',
  },
  payButton: {
    minHeight: 53,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 16,
    backgroundColor: '#0286FF',
  },
  payButtonDisabled: {
    backgroundColor: '#85BDF2',
  },
  payButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  payArrow: {
    color: '#FFFFFF',
    fontSize: 19,
  },
  pressed: {
    opacity: 0.82,
  },
});
