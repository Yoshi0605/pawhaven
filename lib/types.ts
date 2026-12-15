export type OpsRole = 'super_admin' | 'staff' | 'vet';
export type UserRole = 'member' | OpsRole;

export type CareStage =
  | 'intake'
  | 'rehabilitation'
  | 'available'
  | 'pending_adoption'
  | 'adopted'
  | 'sanctuary';

export type QuarantineStatus = 'cleared' | 'quarantine' | 'isolation';
export type BiteHistoryStatus = 'none' | 'observed' | 'incident_logged';

export type ReportUrgency = 'Emergency' | 'Urgent' | 'Standard';
export type ReportStatus = 'new' | 'verified' | 'dispatched' | 'rescued' | 'closed';
export type AdoptionStatus = 'pending' | 'screening' | 'approved' | 'rejected';

export type AuditTargetType =
  | 'report'
  | 'adoption'
  | 'animal'
  | 'staff_role'
  | 'privacy_request'
  | 'policy';

export type PrivacyRequestType = 'access' | 'correction' | 'deletion';
export type PrivacyRequestStatus = 'pending' | 'in_review' | 'resolved';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: 'member';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffRoleRecord {
  uid: string;
  email: string;
  displayName: string;
  role: OpsRole;
  department: string;
  active: boolean;
  assignedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnimalRecord {
  id: string;
  name: string;
  species: string;
  breedOrType?: string;
  age: string;
  sex: 'Male' | 'Female';
  careStage: CareStage;
  intakeDate?: string;
  rescueCode?: string;
  description?: string;
  photo?: string;
  vaccinated: boolean;
  rabiesVaccinated: boolean;
  rabiesDate?: string;
  dewormed: boolean;
  spayedNeutered: boolean;
  quarantineStatus: QuarantineStatus;
  biteHistory: BiteHistoryStatus;
  medicalNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportRecord {
  id: string;
  code: string;
  accountId: string;
  accountType: 'google' | 'emergency_guest';
  accountName?: string;
  accountEmail?: string;
  reporterName?: string;
  contact: string;
  species: string;
  animalCount: number;
  urgency: ReportUrgency;
  injured: 'Yes' | 'No' | 'Not sure';
  aggressiveOrThreat: 'Yes' | 'No' | 'Not sure';
  stillThere: 'Yes' | 'No' | 'Not sure';
  description: string;
  address: string;
  barangay?: string;
  lat?: number | null;
  lng?: number | null;
  placeId?: string;
  photo?: string;
  status: ReportStatus;
  assignedStaffEmail?: string;
  staffNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdoptionRecord {
  id: string;
  code: string;
  animalId: string;
  animalName: string;
  accountId: string;
  accountEmail: string;
  applicantName: string;
  contact: string;
  age: number;
  city: string;
  occupation?: string;
  housing: 'House' | 'Apartment' | 'Condo' | 'Other';
  ownsOrRents: 'Own' | 'Rent';
  householdSize: number;
  hasYard: 'Yes' | 'No';
  otherPets?: string;
  experience: string;
  hoursAlone: string;
  visitTime: 'Anytime' | 'Weekdays' | 'Weekends';
  reason: string;
  agreedHomeVisit: boolean;
  agreedLifetimeCare: boolean;
  agreedRabiesCompliance: boolean;
  agreedPrivacy: boolean;
  status: AdoptionStatus;
  reviewNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrackingEntry {
  code: string;
  kind: 'report' | 'adoption';
  label: string;
  status: ReportStatus | AdoptionStatus;
  summaryNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: OpsRole;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface PrivacyRequestRecord {
  id: string;
  accountId: string;
  accountEmail: string;
  requesterName: string;
  requestType: PrivacyRequestType;
  targetCode?: string;
  details: string;
  status: PrivacyRequestStatus;
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicStats {
  rescuedCount: number;
  adoptedCount: number;
  availableCount: number;
  sanctuaryCount: number;
  activeReportsCount: number;
  updatedAt?: unknown;
}

export interface ActiveAccount {
  id: string;
  type: 'google' | 'emergency_guest';
  name: string;
  email: string;
  photoURL?: string;
  opsRole: OpsRole | null;
}

export const STARTER_ANIMALS: Omit<AnimalRecord, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'Biscuit',
    species: 'Dog',
    breedOrType: 'Aspin (Philippine Native)',
    age: '8 months',
    sex: 'Male',
    careStage: 'available',
    intakeDate: '2026-02-14',
    rescueCode: 'RP-SEED01',
    description:
      'Playful young Aspin rescued near a neighborhood market. Responds well to gentle leash walks and daily routines.',
    photo: '/images/biscuit.jpg',
    vaccinated: true,
    rabiesVaccinated: true,
    rabiesDate: '2026-03-01',
    dewormed: true,
    spayedNeutered: false,
    quarantineStatus: 'cleared',
    biteHistory: 'none',
    medicalNotes: '5-in-1 and anti-rabies current; neuter scheduled.',
  },
  {
    name: 'Mingming',
    species: 'Cat',
    breedOrType: 'Puspin (Tortoiseshell)',
    age: '2 years',
    sex: 'Female',
    careStage: 'available',
    intakeDate: '2026-01-22',
    rescueCode: 'RP-SEED02',
    description:
      'Calm tortoiseshell cat who enjoys quiet sunny windows. Litter-trained, indoor-ready, and cleared for adoption.',
    photo: '/images/mingming.jpg',
    vaccinated: true,
    rabiesVaccinated: true,
    rabiesDate: '2026-02-10',
    dewormed: true,
    spayedNeutered: true,
    quarantineStatus: 'cleared',
    biteHistory: 'none',
    medicalNotes: 'Cleared by vet; FVRCP and anti-rabies current, spayed.',
  },
  {
    name: 'Mango',
    species: 'Dog',
    breedOrType: 'Aspin Mix',
    age: '3 years',
    sex: 'Male',
    careStage: 'sanctuary',
    intakeDate: '2025-11-08',
    rescueCode: 'RP-SEED03',
    description:
      'Gentle dog recovering from past road trauma. Thrives in calm sanctuary routines with steady mobility support.',
    photo: '/images/mango.jpg',
    vaccinated: true,
    rabiesVaccinated: true,
    rabiesDate: '2026-01-15',
    dewormed: true,
    spayedNeutered: true,
    quarantineStatus: 'cleared',
    biteHistory: 'none',
    medicalNotes: 'Dewormed, vaccinated, neutered, ongoing joint care.',
  },
];
