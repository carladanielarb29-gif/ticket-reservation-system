export interface SeedTier {
  id: string;
  name: string;
  priceCents: number;
  capacity: number;
}

export interface SeedEvent {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  description: string;
  tiers: SeedTier[];
}

// Fixed ids keep the seed idempotent and make the data easy to reference in tests and curl examples.
export const seedEvents: SeedEvent[] = [
  {
    id: '3f1c2a9e-8b7d-4e21-9c55-1a2b3c4d5e01',
    name: 'Summer Music Festival',
    startsAt: '2026-10-10T18:00:00Z',
    location: 'Central Park Amphitheater',
    description: 'Annual outdoor music festival featuring top artists across multiple stages.',
    tiers: [
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a11', name: 'VIP', priceCents: 15000, capacity: 50 },
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a12', name: 'General Admission', priceCents: 4500, capacity: 500 },
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a13', name: 'Early Bird', priceCents: 3000, capacity: 100 },
    ],
  },
  {
    id: '7a4e9d12-0c3b-4f8a-a1d6-2b3c4d5e6f02',
    name: 'Tech Conference 2026',
    startsAt: '2026-11-05T09:00:00Z',
    location: 'Convention Center Hall A',
    description: 'Two-day conference covering the latest in software engineering and cloud infrastructure.',
    tiers: [
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a21', name: 'Premium', priceCents: 20000, capacity: 30 },
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a22', name: 'Standard', priceCents: 8000, capacity: 200 },
    ],
  },
  {
    id: 'b9d03e47-5f2a-4c19-8e7b-3c4d5e6f7a03',
    name: 'Comedy Night',
    startsAt: '2026-10-03T20:00:00Z',
    location: 'Downtown Theater',
    description: 'An evening of stand-up comedy with three headlining comedians.',
    tiers: [
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a31', name: 'Front Row', priceCents: 6000, capacity: 20 },
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a32', name: 'Regular', priceCents: 2500, capacity: 150 },
    ],
  },
  {
    id: 'e2a8f6c1-9d4b-4a37-b2c8-4d5e6f7a8b04',
    name: 'Art Exhibition Opening',
    startsAt: '2026-10-25T17:00:00Z',
    location: 'City Gallery',
    description: 'Opening night of the contemporary art exhibition with artist meet-and-greet.',
    tiers: [
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a41', name: 'VIP Opening', priceCents: 10000, capacity: 40 },
      { id: '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a42', name: 'General Entry', priceCents: 1500, capacity: 300 },
    ],
  },
];
