/**
 * RideNest Global Design System tokens:
 * Primary: #0E7A5A, Background: #F6F8F5, Card: #FFFFFF, Text: #111827, Button Radius: 12px
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Brand = {
  name: 'RideNest',
  primary: '#0E7A5A',
  primarySoft: '#E7F5F0',
  background: '#F6F8F5',
  card: '#FFFFFF',
  text: '#111827',
  textMuted: '#4B5563',
  border: '#E2E8F0',
  buttonRadius: 12,
} as const;

export const Colors = {
  light: {
    text: '#111827',
    background: '#F6F8F5',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E2E8F0',
    textSecondary: '#4B5563',
  },
  dark: {
    text: '#F9FAFB',
    background: '#111827',
    backgroundElement: '#1F2937',
    backgroundSelected: '#374151',
    textSecondary: '#9CA3AF',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'sans-serif',
    serif: 'serif',
    rounded: 'sans-serif',
    mono: 'monospace',
  },
  web: {
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    serif: 'Georgia, serif',
    rounded: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
