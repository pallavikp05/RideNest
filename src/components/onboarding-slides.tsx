import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const slides = [
  {
    eyebrow: 'MOVE WITH EASE',
    title: 'Your city,\nyour way.',
    description: 'Find a ride that fits your day, and get there without the guesswork.',
    mark: '01',
  },
  {
    eyebrow: 'RIDES THAT FIT',
    title: 'The right ride\nis right here.',
    description: 'Choose from comfortable rides for quick trips, group plans, and everything between.',
    mark: '02',
  },
  {
    eyebrow: 'READY WHEN YOU ARE',
    title: 'A better ride\nstarts now.',
    description: 'Set your destination, pick your ride, and leave the rest to us.',
    mark: '03',
  },
];

export function OnboardingSlides() {
  const [activeSlide, setActiveSlide] = useState(0);
  const slide = slides[activeSlide];
  const isLastSlide = activeSlide === slides.length - 1;

  const continueToSignIn = () => router.push('/(auth)/sign-in');

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>R</Text>
          </View>
          <Text style={styles.brandName}>RideNest</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={continueToSignIn} hitSlop={12}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <View style={styles.artCard}>
          <View style={styles.artGlow} />
          <View style={styles.artRoad} />
          <View style={styles.artRoadLine} />
          <View style={styles.mapBlockOne} />
          <View style={styles.mapBlockTwo} />
          <View style={styles.mapBlockThree} />
          <View style={styles.artBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.artBadgeText}>Your ride is nearby</Text>
          </View>
          <View style={styles.locationPin}>
            <View style={styles.locationPinCore} />
          </View>
          <View style={styles.carPill}>
            <View style={styles.carGlyph}>
              <View style={styles.carRoof} />
              <View style={styles.carBody} />
              <View style={[styles.carWheel, styles.carWheelLeft]} />
              <View style={[styles.carWheel, styles.carWheelRight]} />
            </View>
            <Text style={styles.carPillText}>RideNest</Text>
          </View>
          <Text style={styles.artCounter}>{slide.mark}</Text>
        </View>

        <View style={styles.copy}>
          <Text style={styles.eyebrow}>{slide.eyebrow}</Text>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.description}>{slide.description}</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.pagination} accessibilityLabel={`Slide ${activeSlide + 1} of 3`}>
          {slides.map((item, index) => (
            <View
              key={item.mark}
              style={[styles.dot, index === activeSlide && styles.activeDot]}
            />
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => (isLastSlide ? continueToSignIn() : setActiveSlide(activeSlide + 1))}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
          <Text style={styles.primaryButtonText}>
            {isLastSlide ? 'Get started' : 'Continue'}
          </Text>
          <Text style={styles.buttonArrow}>→</Text>
        </Pressable>
        {activeSlide > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setActiveSlide(activeSlide - 1)}
            style={styles.backButton}>
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F6F8F5',
    paddingHorizontal: 24,
  },
  topBar: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0E7A5A',
  },
  brandMarkText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  brandName: {
    color: '#102033',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  skip: {
    color: '#728096',
    fontSize: 14,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  artCard: {
    height: 310,
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: '#E6F2EE',
    position: 'relative',
  },
  artGlow: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: '#D1EAE2',
    right: -62,
    top: 16,
  },
  artRoad: {
    position: 'absolute',
    width: 500,
    height: 84,
    left: -55,
    top: 121,
    borderRadius: 48,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '-31deg' }],
  },
  artRoadLine: {
    position: 'absolute',
    width: 500,
    height: 2,
    left: -54,
    top: 163,
    backgroundColor: '#A7D7C7',
    transform: [{ rotate: '-31deg' }],
  },
  mapBlockOne: {
    position: 'absolute',
    width: 75,
    height: 62,
    left: 28,
    top: 29,
    borderRadius: 18,
    backgroundColor: '#CFE8DF',
    transform: [{ rotate: '-12deg' }],
  },
  mapBlockTwo: {
    position: 'absolute',
    width: 54,
    height: 78,
    right: 42,
    top: 40,
    borderRadius: 16,
    backgroundColor: '#CFE8DF',
    transform: [{ rotate: '14deg' }],
  },
  mapBlockThree: {
    position: 'absolute',
    width: 86,
    height: 44,
    right: 80,
    bottom: 26,
    borderRadius: 15,
    backgroundColor: '#CFE8DF',
    transform: [{ rotate: '-10deg' }],
  },
  artBadge: {
    position: 'absolute',
    top: 26,
    left: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#24C18A',
  },
  artBadgeText: {
    color: '#26384D',
    fontSize: 12,
    fontWeight: '700',
  },
  locationPin: {
    position: 'absolute',
    top: 94,
    right: 67,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#1C6FC0',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  locationPinCore: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 5,
    borderColor: '#0286FF',
    backgroundColor: '#FFFFFF',
  },
  carPill: {
    position: 'absolute',
    bottom: 54,
    left: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    shadowColor: '#1C6FC0',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
  carGlyph: {
    width: 28,
    height: 20,
    justifyContent: 'center',
  },
  carRoof: {
    alignSelf: 'center',
    width: 15,
    height: 7,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    backgroundColor: '#8FC8FF',
  },
  carBody: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#0286FF',
  },
  carWheel: {
    position: 'absolute',
    bottom: 0,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#173550',
  },
  carWheelLeft: {
    left: 5,
  },
  carWheelRight: {
    right: 5,
  },
  carPillText: {
    color: '#22354A',
    fontSize: 13,
    fontWeight: '700',
  },
  artCounter: {
    position: 'absolute',
    right: 22,
    bottom: 20,
    color: '#8ABBE9',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  copy: {
    paddingTop: 32,
    paddingHorizontal: 4,
  },
  eyebrow: {
    color: '#0E7A5A',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  title: {
    marginTop: 11,
    color: '#111827',
    fontSize: 36,
    lineHeight: 42,
    fontWeight: '800',
    letterSpacing: -1.4,
  },
  description: {
    maxWidth: 340,
    marginTop: 10,
    color: '#728096',
    fontSize: 15,
    lineHeight: 23,
  },
  footer: {
    paddingTop: 12,
    paddingBottom: 18,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    marginBottom: 20,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#D6E0EB',
  },
  activeDot: {
    width: 22,
    backgroundColor: '#0E7A5A',
  },
  primaryButton: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 12,
    backgroundColor: '#0E7A5A',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  buttonArrow: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '500',
  },
  backButton: {
    alignSelf: 'center',
    padding: 12,
    marginTop: 6,
  },
  backButtonText: {
    color: '#728096',
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.84,
  },
});
