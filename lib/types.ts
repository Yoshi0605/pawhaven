export type AnimalStatus = 'available' | 'pending' | 'adopted';
export type ReportStatus = 'new' | 'dispatched' | 'rescued' | 'closed';
export type AdoptionStatus = 'pending' | 'approved' | 'rejected';

export interface AnimalRecord {
  id: string;
  name: string;
  species: string;
  age: string;
  sex: 'Male' | 'Female';
  description: string;
  photo: string;
  status: AnimalStatus;
  vaccinated: boolean;
  rabiesVaccinated: boolean;
  spayedNeutered: boolean;
  medicalNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportRecord {
  id: string;
  code: string;
  accountId: string;
  accountType: 'google' | 'demo';
  accountName: string;
  accountEmail: string;
  reporterName: string;
  contact: string;
  species: string;
  animalCount: number;
  urgency: 'Emergency' | 'Needs help soon' | 'Not urgent';
  injured: 'Yes' | 'No' | 'Not sure';
  stillThere: 'Yes' | 'No' | 'Not sure';
  description: string;
  address: string;
  lat: number | null;
  lng: number | null;
  photo: string;
  status: ReportStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdoptionRecord {
  id: string;
  code: string;
  animalId: string;
  animalName: string;
  accountId: string;
  accountType: 'google' | 'demo';
  accountEmail: string;
  applicantName: string;
  contact: string;
  age: number;
  city: string;
  occupation: string;
  housing: 'House' | 'Apartment' | 'Condo' | 'Other';
  ownsOrRents: 'Own' | 'Rent';
  householdSize: number;
  hasYard: 'Yes' | 'No';
  otherPets: string;
  experience: string;
  hoursAlone: string;
  visitTime: 'Anytime' | 'Weekdays' | 'Weekends';
  reason: string;
  agreedHomeVisit: boolean;
  agreedLifetimeCare: boolean;
  agreedPrivacy: boolean;
  status: AdoptionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrackingEntry {
  code: string;
  kind: 'report' | 'adoption';
  label: string;
  status: ReportStatus | AdoptionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicStats {
  rescuedCount: number;
  adoptedCount: number;
  availableCount: number;
}

export interface ActiveAccount {
  id: string;
  type: 'google' | 'demo';
  name: string;
  email: string;
  photoURL?: string;
}

export const STARTER_ANIMALS: Omit<AnimalRecord, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'Biscuit',
    species: 'Dog',
    age: '8 months',
    sex: 'Male',
    description: 'Playful, affectionate puppy rescued near a neighborhood market. Responds well to gentle leash training and loves people.',
    photo: '/images/biscuit.jpg',
    status: 'available',
    vaccinated: true,
    rabiesVaccinated: true,
    spayedNeutered: false,
    medicalNotes: '5-in-1 and anti-rabies current; scheduled for neuter check-up.',
  },
  {
    name: 'Mingming',
    species: 'Cat',
    age: '2 years',
    sex: 'Female',
    description: 'Calm tortoiseshell cat who enjoys quiet sunlit windows and gentle company. Litter trained and comfortable indoors.',
    photo: '/images/mingming.jpg',
    status: 'available',
    vaccinated: true,
    rabiesVaccinated: true,
    spayedNeutered: true,
    medicalNotes: 'Cleared by shelter vet; FVRCP & rabies updated, spayed.',
  },
  {
    name: 'Mango',
    species: 'Dog',
    age: '3 years',
    sex: 'Male',
    description: 'Steady, good-natured golden mixed-breed dog. Walks calmly on a leash and gets along well with other gentle dogs.',
    photo: '/images/mango.jpg',
    status: 'available',
    vaccinated: true,
    rabiesVaccinated: true,
    spayedNeutered: true,
    medicalNotes: 'Dewormed, 5-in-1 & rabies vaccinated, neutered and cleared.',
  },
];
