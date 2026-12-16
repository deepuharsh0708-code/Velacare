import type {
  CareContact,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  TrendAnalysisResult,
  UserProfile,
} from '../types/health';
import { getTodayIsoDate } from '../utils/healthLogic';

export const DEMO_UID = 'demo_user_velacare';

export const DEMO_PROFILE: UserProfile = {
  uid: DEMO_UID,
  firstName: 'Maya',
  surname: 'Sharma',
  preferredName: 'Maya',
  email: 'maya.demo@velacare.app',
  age: '34',
  dob: '1992-05-14',
  weight: '62 kg',
  height: '165 cm',
  bloodGroup: 'O+',
  symptoms: 'Mild morning sinus pressure, occasional dry cough',
  allergies: 'Penicillin (mild rash)',
  conditions: 'Seasonal allergic sinusitis, borderline Vitamin D deficiency',
  sosNote: 'Emergency contacts have spare key. Check medicine list before administering antibiotics.',
  profileCompleted: true,
};

export function createDemoMedicines(): MedicineItem[] {
  const today = getTodayIsoDate();
  return [
    {
      id: 'med_demo_1',
      ownerId: DEMO_UID,
      name: 'Cefuroxime Axetil',
      dosageQuantity: '1 tablet (500 mg)',
      timingSlot: 'Morning',
      scheduledTime: '08:30 AM',
      mealInstruction: 'After breakfast',
      notes: 'Complete full 7-day bacterial sinusitis course.',
      takenToday: true,
      lastTakenDate: today,
    },
    {
      id: 'med_demo_2',
      ownerId: DEMO_UID,
      name: 'Fluticasone Nasal Spray',
      dosageQuantity: '2 sprays each nostril',
      timingSlot: 'Morning',
      scheduledTime: '09:00 AM',
      mealInstruction: 'Anytime',
      notes: 'Aim slightly outward away from nasal septum.',
      takenToday: false,
      lastTakenDate: '',
    },
    {
      id: 'med_demo_3',
      ownerId: DEMO_UID,
      name: 'Vitamin D3 (Cholecalciferol)',
      dosageQuantity: '1 softgel (2000 IU)',
      timingSlot: 'Afternoon',
      scheduledTime: '01:30 PM',
      mealInstruction: 'After lunch',
      notes: 'Take with a meal containing healthy fats.',
      takenToday: false,
      lastTakenDate: '',
    },
    {
      id: 'med_demo_4',
      ownerId: DEMO_UID,
      name: 'Montelukast',
      dosageQuantity: '1 tablet (10 mg)',
      timingSlot: 'Night',
      scheduledTime: '09:30 PM',
      mealInstruction: 'Before sleep',
      notes: 'Helps reduce nighttime airway inflammation.',
      takenToday: false,
      lastTakenDate: '',
    },
  ];
}

export const DEMO_PRESCRIPTIONS: PrescriptionRecord[] = [
  {
    id: 'rx_demo_1',
    ownerId: DEMO_UID,
    title: 'ENT Clinic Visit — Acute Sinusitis',
    recordedDate: '2026-12-10',
    conditionName: 'Acute Maxillary Sinusitis',
    diagnosisSummary:
      'Inflammation and secondary bacterial congestion in the maxillary sinuses following a viral upper respiratory episode, causing facial pressure and post-nasal drip.',
    possibleCauses: [
      'Unresolved viral cold leading to blocked sinus drainage',
      'Seasonal airborne allergens increasing mucosal swelling',
      'Dry indoor air slowing ciliary mucus clearance',
    ],
    medicalGuidance: [
      'Complete the prescribed Cefuroxime course for all 7 days even if facial pain fades earlier.',
      'Continue intranasal corticosteroid spray once daily to reduce turbinate swelling.',
      'Schedule a follow-up ENT visit if fever rises above 101°F or periorbital swelling appears.',
    ],
    selfCareGuidance: [
      'Use warm isotonic saline nasal rinses twice daily before applying nasal spray.',
      'Drink 2.5 liters of warm fluids daily to thin mucus secretions.',
      'Sleep with head slightly elevated and run a clean cool-mist humidifier at night.',
    ],
    symptomQuestions: [
      'Are you still noticing tenderness around your cheekbones or forehead when leaning forward?',
      'Has nasal discharge shifted from thick yellow-green toward clearer fluid?',
      'Have you experienced any stomach upset after taking the antibiotic?',
    ],
    answeredSymptoms: '',
    refinedAdvice: '',
    status: 'active',
  },
];

export const DEMO_CHECKUPS: CheckupReport[] = [
  {
    id: 'chk_demo_1',
    ownerId: DEMO_UID,
    title: 'Initial ENT & Blood Panel Checkup',
    reportDate: '2026-10-18',
    findingsSummary:
      'Elevated inflammatory markers with persistent nasal congestion, mild anemia, and low Vitamin D levels.',
    markersText: 'WBC: 12.8 x10^9/L (High), CRP: 18 mg/L (High), Vitamin D: 19 ng/mL (Low), BP: 128/82 mmHg',
  },
  {
    id: 'chk_demo_2',
    ownerId: DEMO_UID,
    title: 'Follow-up Primary Care Review',
    reportDate: '2026-11-22',
    findingsSummary:
      'Sinus inflammation partially improving after nasal spray adherence; Vitamin D beginning to climb.',
    markersText: 'WBC: 9.6 x10^9/L (Borderline), CRP: 9 mg/L (Borderline), Vitamin D: 26 ng/mL (Low), BP: 122/78 mmHg',
  },
  {
    id: 'chk_demo_3',
    ownerId: DEMO_UID,
    title: 'December Checkup & Repeat Lab',
    reportDate: '2026-12-12',
    findingsSummary:
      'White blood cell count and inflammation markers returned toward baseline; fasting glucose slightly above optimal range.',
    markersText: 'WBC: 7.1 x10^9/L (Normal), CRP: 3.2 mg/L (Normal), Vitamin D: 33 ng/mL (Normal), Fasting Glucose: 106 mg/dL (Slightly High)',
  },
];

export const DEMO_TREND_ANALYSIS: TrendAnalysisResult = {
  overallStatus: 'Improving',
  headline: 'Primary sinus inflammation is steadily resolving, with one mild metabolic marker to watch.',
  summary:
    'Between October 18 and December 12, your inflammatory markers (WBC and CRP) normalized cleanly and Vitamin D crossed into the healthy range. Fasting glucose rose slightly to 106 mg/dL in the latest checkup and warrants routine dietary monitoring.',
  markerDeltas: [
    {
      marker: 'White Blood Cell Count (WBC)',
      previousValue: '12.8 x10^9/L',
      latestValue: '7.1 x10^9/L',
      direction: 'Normal',
      interpretation: 'Infection and acute immune response have subsided into normal range.',
    },
    {
      marker: 'C-Reactive Protein (CRP)',
      previousValue: '18 mg/L',
      latestValue: '3.2 mg/L',
      direction: 'Normal',
      interpretation: 'Systemic inflammation dropped significantly over 8 weeks.',
    },
    {
      marker: 'Vitamin D (25-OH)',
      previousValue: '19 ng/mL',
      latestValue: '33 ng/mL',
      direction: 'Normal',
      interpretation: 'Supplement routine successfully corrected prior deficiency.',
    },
    {
      marker: 'Fasting Blood Glucose',
      previousValue: '94 mg/dL (Oct)',
      latestValue: '106 mg/dL',
      direction: 'High',
      interpretation: 'Mildly elevated above 100 mg/dL; recheck at next morning fasting lab.',
    },
  ],
  medicalSuggestions: [
    'Confirm with your primary physician whether to taper Vitamin D3 from 2000 IU to a maintenance dose.',
    'Request a repeat fasting glucose or HbA1c check at your next routine physical.',
    'Keep a brief log of any lingering morning sinus pressure before stopping nasal therapy.',
  ],
  selfCareSuggestions: [
    'Pair evening carbohydrates with fiber and protein and take a 15-minute post-dinner walk.',
    'Maintain 2+ liters of daily hydration and regular sleep timing.',
    'Continue weekly saline nasal hygiene during dry winter weeks.',
  ],
};

export const DEMO_CARE_CONTACTS: CareContact[] = [
  {
    id: 'care_demo_1',
    ownerId: DEMO_UID,
    name: 'Dr. Kavita Nair',
    role: 'Primary Care Physician',
    phone: '+1 (555) 234-8910',
    notes: 'Riverbend Family Clinic · Mon–Fri 9 AM – 5 PM',
    isPrimary: true,
  },
  {
    id: 'care_demo_2',
    ownerId: DEMO_UID,
    name: 'Arjun Mehta',
    role: 'Spouse / Emergency Contact',
    phone: '+1 (555) 892-3411',
    notes: 'Lives at same address · Has spare key and insurance card copy',
    isPrimary: true,
  },
];

/**
 * Generates a realistic clinical prescription PNG image via an offscreen HTML canvas
 * so users without a file on hand can test real Gemini multimodal analysis end-to-end.
 */
export function generateSamplePrescriptionDataUrl(): { dataUrl: string; base64: string; mimeType: 'image/png' } {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', base64: '', mimeType: 'image/png' };
  }

  // Paper backdrop
  ctx.fillStyle = '#FCFDFC';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top clinical band
  ctx.fillStyle = '#0F766E';
  ctx.fillRect(0, 0, canvas.width, 16);

  // Clinic Header
  ctx.fillStyle = '#132320';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('RIVERBEND MEDICAL CLINIC', 64, 92);

  ctx.fillStyle = '#4E615D';
  ctx.font = '20px sans-serif';
  ctx.fillText('Dr. Kavita Nair, MD (Internal Medicine)  |  Reg. No. 48291-A', 64, 130);
  ctx.fillText('420 Pinecrest Avenue, Suite 210  |  Tel: (555) 234-8910', 64, 160);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 188);
  ctx.lineTo(896, 188);
  ctx.stroke();

  // Patient info
  ctx.fillStyle = '#132320';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Patient: Maya S.   |   Age: 34   |   Date: 15 Dec 2026', 64, 234);

  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('Chief Complaint: Persistent cough, mild evening fever (100.4 F), chest tightness x 4 days.', 64, 280);
  ctx.fillText('Clinical Assessment: Acute Bronchitis (Post-viral airway inflammation)', 64, 318);

  // Rx symbol
  ctx.fillStyle = '#0F766E';
  ctx.font = 'bold 54px serif';
  ctx.fillText('Rx', 64, 410);

  const lines = [
    {
      med: '1. Tab. Azithromycin 500 mg',
      sig: '    Take 1 tablet once daily at 9:00 AM after breakfast for 5 days.',
    },
    {
      med: '2. Syp. Ambroxol + Guaifenesin (100 mL)',
      sig: '    Take 10 mL (2 tsp) twice daily (Morning 8:30 AM & Night 9:00 PM) after food.',
    },
    {
      med: '3. Tab. Paracetamol 650 mg',
      sig: '    Take 1 tablet in the Evening (6:00 PM) after snacks if fever or body ache persists.',
    },
    {
      med: '4. Budesonide Nebulizer / Steam Inhalation',
      sig: '    Use once at Night before sleep for 7 days.',
    },
  ];

  let y = 472;
  for (const item of lines) {
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(item.med, 74, y);
    y += 36;
    ctx.fillStyle = '#334155';
    ctx.font = '20px sans-serif';
    ctx.fillText(item.sig, 74, y);
    y += 66;
  }

  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(64, 880);
  ctx.lineTo(896, 880);
  ctx.stroke();

  ctx.fillStyle = '#132320';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Advice: Warm fluids, voice rest, avoid cold beverages & smoke.', 64, 926);
  ctx.fillStyle = '#4E615D';
  ctx.font = '19px sans-serif';
  ctx.fillText('Review in 5 days or sooner if shortness of breath or high fever occurs.', 64, 962);

  ctx.fillStyle = '#0F766E';
  ctx.font = 'italic 24px serif';
  ctx.fillText('Dr. Kavita Nair, MD', 650, 1040);

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  return { dataUrl, base64, mimeType: 'image/png' };
}
