import { StyleSheet, Text, View } from 'react-native';

export function RideMap() {
  return (
    <View accessibilityLabel="Map showing nearby rides" style={styles.map}>
      <View style={styles.park} />
      <View style={styles.blockOne} />
      <View style={styles.blockTwo} />
      <View style={styles.blockThree} />
      <View style={styles.blockFour} />
      <View style={styles.roadHorizontal} />
      <View style={styles.roadVertical} />
      <View style={styles.roadDiagonal} />
      <View style={styles.route} />
      <View style={styles.routeDot} />
      <View style={styles.destinationPin}>
        <View style={styles.destinationCore} />
      </View>
      <View style={styles.carMarker}>
        <Text style={styles.carMarkerText}>R</Text>
      </View>
      <View style={styles.mapLabel}>
        <Text style={styles.mapLabelTitle}>Nearby</Text>
        <Text style={styles.mapLabelDetail}>3 drivers in your area</Text>
      </View>
      <View style={styles.compass}>
        <Text style={styles.compassText}>N</Text>
        <View style={styles.compassNeedle} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    height: 190,
    overflow: 'hidden',
    borderRadius: 23,
    backgroundColor: '#E7F1E9',
    position: 'relative',
  },
  park: {
    position: 'absolute',
    top: -26,
    right: -18,
    width: 136,
    height: 117,
    borderRadius: 36,
    backgroundColor: '#D6EADB',
    transform: [{ rotate: '16deg' }],
  },
  blockOne: {
    position: 'absolute',
    left: 13,
    top: 13,
    width: 74,
    height: 47,
    borderRadius: 13,
    backgroundColor: '#DCEBDD',
  },
  blockTwo: {
    position: 'absolute',
    left: 29,
    bottom: 11,
    width: 94,
    height: 51,
    borderRadius: 14,
    backgroundColor: '#DCEBDD',
  },
  blockThree: {
    position: 'absolute',
    right: 10,
    bottom: 12,
    width: 83,
    height: 45,
    borderRadius: 13,
    backgroundColor: '#DCEBDD',
  },
  blockFour: {
    position: 'absolute',
    right: 40,
    top: 22,
    width: 45,
    height: 48,
    borderRadius: 13,
    backgroundColor: '#D2E5D5',
  },
  roadHorizontal: {
    position: 'absolute',
    top: 87,
    left: -15,
    width: '120%',
    height: 24,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '-8deg' }],
  },
  roadVertical: {
    position: 'absolute',
    left: '59%',
    top: -35,
    width: 20,
    height: 270,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '24deg' }],
  },
  roadDiagonal: {
    position: 'absolute',
    left: '7%',
    top: 39,
    width: '100%',
    height: 13,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#FFFFFF',
    transform: [{ rotate: '22deg' }],
  },
  route: {
    position: 'absolute',
    top: 67,
    left: '29%',
    width: '36%',
    height: 54,
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderColor: '#0286FF',
    borderBottomRightRadius: 28,
    transform: [{ rotate: '-17deg' }],
  },
  routeDot: {
    position: 'absolute',
    top: 112,
    left: '28%',
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#0286FF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  destinationPin: {
    position: 'absolute',
    top: 48,
    right: '32%',
    width: 29,
    height: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    shadowColor: '#143555',
    shadowOpacity: 0.14,
    shadowRadius: 7,
    elevation: 3,
  },
  destinationCore: {
    width: 12,
    height: 12,
    borderWidth: 3,
    borderColor: '#FF9455',
    borderRadius: 6,
  },
  carMarker: {
    position: 'absolute',
    top: 116,
    right: '20%',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#0286FF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#143555',
    shadowOpacity: 0.2,
    shadowRadius: 7,
    elevation: 4,
  },
  carMarkerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  mapLabel: {
    position: 'absolute',
    left: 12,
    top: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  mapLabelTitle: {
    color: '#21384D',
    fontSize: 11,
    fontWeight: '800',
  },
  mapLabelDetail: {
    marginTop: 2,
    color: '#8996A4',
    fontSize: 9,
  },
  compass: {
    position: 'absolute',
    top: 13,
    right: 13,
    width: 27,
    height: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  compassText: {
    color: '#708196',
    fontSize: 8,
    fontWeight: '800',
  },
  compassNeedle: {
    width: 3,
    height: 9,
    marginTop: 1,
    borderRadius: 2,
    backgroundColor: '#0286FF',
    transform: [{ rotate: '30deg' }],
  },
});
