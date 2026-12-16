export type TimingSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export type PrescriptionStatus = 'active' | 'monitoring' | 'resolved';
export type AppTab =
  | 'home'
  | 'vcbo'
  | 'scanner'
  | 'trends'
  | 'medicines'
  | 'care'
  | 'preferences';

export interface UserProfile {
  uid: string;
  firstName: string;
  surname: string;
  preferredName: string;
  email: string;
  age: string;
  dob: string;
  weight: string;
  height: string;
  bloodGroup: string;
  symptoms: string;
  allergies: string;
  conditions: string;
  sosNote: string;
  profileCompleted: boolean;
  updatedAt?: string;
}

export interface ExtractedMedicineDraft {
  name: string;
  dosageQuantity: string;
  timingSlot: TimingSlot;
  scheduledTime: string;
  mealInstruction: string;
  notes: string;
}

export interface PrescriptionHindiTranslation {
  conditionName: string;
  diagnosisSummary: string;
  possibleCauses: string[];
  preventionGuidance: string[];
  medicalGuidance: string[];
  selfCareGuidance: string[];
}

export interface PrescriptionRecord {
  id: string;
  ownerId: string;
  title: string;
  recordedDate: string;
  conditionName: string;
  diagnosisSummary: string;
  possibleCauses: string[];
  preventionGuidance?: string[];
  medicalGuidance: string[];
  selfCareGuidance: string[];
  symptomQuestions: string[];
  answeredSymptoms: string;
  refinedAdvice: string;
  status: PrescriptionStatus;
  extractedMedicines?: ExtractedMedicineDraft[];
  hindiTranslation?: PrescriptionHindiTranslation;
  createdAt?: string;
}

export interface CheckupReport {
  id: string;
  ownerId: string;
  title: string;
  reportDate: string;
  findingsSummary: string;
  markersText: string;
  createdAt?: string;
}

export interface TrendMarkerDelta {
  marker: string;
  previousValue: string;
  latestValue: string;
  direction: 'High' | 'Low' | 'Normal';
  interpretation: string;
}

export interface TrendAnalysisResult {
  overallStatus: 'Improving' | 'Stable' | 'Needs Attention';
  headline: string;
  summary: string;
  markerDeltas: TrendMarkerDelta[];
  medicalSuggestions: string[];
  selfCareSuggestions: string[];
}

export interface MedicineItem {
  id: string;
  ownerId: string;
  name: string;
  dosageQuantity: string;
  timingSlot: TimingSlot;
  scheduledTime: string;
  mealInstruction: string;
  notes: string;
  takenToday: boolean;
  lastTakenDate: string;
  calendarEventId?: string;
  createdAt?: string;
}

export interface CareContact {
  id: string;
  ownerId: string;
  name: string;
  role: string;
  phone: string;
  notes: string;
  isPrimary: boolean;
  createdAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  language?: 'en' | 'hi';
}

export interface ChatThread {
  id: string;
  ownerId: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
  createdAt?: string;
}
