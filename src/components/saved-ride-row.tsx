import { StyleSheet, Text, View } from 'react-native';

import type { SavedRide } from '@/storage/ride-storage';

export function SavedRideRow({ ride }: { ride: SavedRide }) {
  const rideDate = new Date(ride.date).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <View style={styles.row}>
      <View style={styles.rideIcon}>
        <Text style={styles.rideIconText}>{ride.rideName.slice(0, 1)}</Text>
      </View>
      <View style={styles.rideCopy}>
        <Text style={styles.destination} numberOfLines={1}>{ride.to}</Text>
        <Text style={styles.route} numberOfLines={1}>{ride.from} → {ride.to}</Text>
        <Text style={styles.driver} numberOfLines={1}>Driver: {ride.driver} · {rideDate}</Text>
      </View>
      <Text style={styles.price}>{ride.price}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EDF1F5',
  },
  rideIcon: {
    width: 39,
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#EEF6FF',
  },
  rideIconText: {
    color: '#0286FF',
    fontSize: 14,
    fontWeight: '800',
  },
  rideCopy: {
    flex: 1,
    marginLeft: 12,
    paddingRight: 8,
  },
  destination: {
    color: '#26394D',
    fontSize: 13,
    fontWeight: '700',
  },
  route: {
    marginTop: 3,
    color: '#7D8B9B',
    fontSize: 10,
  },
  driver: {
    marginTop: 3,
    color: '#9AA6B5',
    fontSize: 9,
  },
  price: {
    color: '#26394D',
    fontSize: 12,
    fontWeight: '800',
  },
});
