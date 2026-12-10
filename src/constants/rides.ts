export const RIDE_OPTIONS = [
  {
    id: 'nest',
    name: 'Nest',
    subtitle: 'Affordable, everyday rides',
    eta: '3 min',
    price: '$12.40',
    seats: '1–4 seats',
    mark: 'N',
  },
  {
    id: 'comfort',
    name: 'Comfort',
    subtitle: 'Extra room to relax',
    eta: '5 min',
    price: '$18.60',
    seats: '1–4 seats',
    mark: 'C',
  },
  {
    id: 'xl',
    name: 'Nest XL',
    subtitle: 'Room for the whole crew',
    eta: '7 min',
    price: '$25.20',
    seats: '1–6 seats',
    mark: 'X',
  },
] as const;

export type RideOption = (typeof RIDE_OPTIONS)[number];
export type PaymentMethod = 'card' | 'cash';

export function getRideOption(id: string | undefined): RideOption | undefined {
  return RIDE_OPTIONS.find((ride) => ride.id === id);
}
