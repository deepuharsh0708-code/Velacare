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
  symptoms: 'Light morning nose blockage, dry cough',
  allergies: 'Penicillin (mild skin rash)',
  conditions: 'Seasonal sinus cold, low Vitamin D',
  sosNote: 'Family contacts have the spare house key. Please share my medicine list with the doctor.',
  profileCompleted: true,
};

export function createDemoMedicines(): MedicineItem[] {
  const today = getTodayIsoDate();
  return [
    {
      id: 'med_demo_1',
      ownerId: DEMO_UID,
      name: 'Cefuroxime 500 mg',
      dosageQuantity: '1 tablet',
      timingSlot: 'Morning',
      scheduledTime: '08:30 AM',
      mealInstruction: 'After breakfast',
      notes: 'Finish the full 7-day course so the infection clears fully.',
      takenToday: true,
      lastTakenDate: today,
    },
    {
      id: 'med_demo_2',
      ownerId: DEMO_UID,
      name: 'Fluticasone Nose Spray',
      dosageQuantity: '2 sprays each side',
      timingSlot: 'Morning',
      scheduledTime: '09:00 AM',
      mealInstruction: 'Anytime',
      notes: 'Spray gently outward inside each nostril.',
      takenToday: false,
      lastTakenDate: '',
    },
    {
      id: 'med_demo_3',
      ownerId: DEMO_UID,
      name: 'Vitamin D3 (2000 IU)',
      dosageQuantity: '1 soft capsule',
      timingSlot: 'Afternoon',
      scheduledTime: '01:30 PM',
      mealInstruction: 'After lunch',
      notes: 'Works best when taken right after a meal.',
      takenToday: false,
      lastTakenDate: '',
    },
    {
      id: 'med_demo_4',
      ownerId: DEMO_UID,
      name: 'Montelukast 10 mg',
      dosageQuantity: '1 tablet',
      timingSlot: 'Night',
      scheduledTime: '09:30 PM',
      mealInstruction: 'Before bedtime',
      notes: 'Helps keep breathing calm through the night.',
      takenToday: false,
      lastTakenDate: '',
    },
  ];
}

export const DEMO_PRESCRIPTIONS: PrescriptionRecord[] = [
  {
    id: 'rx_demo_1',
    ownerId: DEMO_UID,
    title: 'Clinic Visit — Sinus Cold & Pressure',
    recordedDate: '2026-12-10',
    conditionName: 'Blocked Sinus & Mild Infection',
    diagnosisSummary:
      'Your nose and cheek passages became swollen after a normal viral cold, trapping fluid and causing light forehead pressure and throat tickle.',
    possibleCauses: [
      'A lingering cold virus that blocked your nose drainage',
      'Seasonal dust or pollen making your nose swell inside',
      'Dry bedroom air slowing down natural mucus clearing',
    ],
    preventionGuidance: [
      'Avoid chilled drinks, ice cream, and dusty rooms until pressure clears',
      'Do not stop your 7-day medicine halfway even if you feel better on day 3',
      'Wear a light mask outdoors on windy or dusty evenings',
    ],
    medicalGuidance: [
      'Take your Cefuroxime tablet after breakfast for all 7 days.',
      'Use the daily nose spray once each morning to open up breathing.',
      'Call your doctor if high fever returns or cheek pain gets worse.',
    ],
    selfCareGuidance: [
      'Rinse your nose gently with warm salt water twice a day.',
      'Drink 8 to 10 glasses of warm water or herbal tea through the day.',
      'Keep your head slightly raised on an extra pillow while sleeping.',
    ],
    symptomQuestions: [
      'Does your forehead or cheek still feel heavy when you bend forward?',
      'Is your nose feeling clearer compared to two days ago?',
      'Are your medicines sitting well with your stomach after meals?',
    ],
    answeredSymptoms: '',
    refinedAdvice: '',
    status: 'active',
    hindiTranslation: {
      conditionName: 'साइनस की जकड़न और हल्का संक्रमण',
      diagnosisSummary:
        'सामान्य जुकाम के बाद आपकी नाक और गाल के पास की नलियां सूज गई हैं, जिससे हल्का भारीपन और गले में खराश महसूस हो रही है।',
      possibleCauses: [
        'पुराने जुकाम की वजह से नाक की नली का बंद होना',
        'मौसमी धूल या एलर्जी के कारण नाक में सूजन आना',
        'कमरे की सूखी हवा से बलगम का बाहर न निकल पाना',
      ],
      preventionGuidance: [
        'जब तक भारीपन पूरी तरह ठीक न हो, ठंडे पेय और धूल भरी जगहों से बचें',
        'तबीयत बेहतर लगने पर भी 7 दिन की दवा बीच में न रोकें',
        'शाम को बाहर निकलते समय हल्का मास्क पहनें',
      ],
      medicalGuidance: [
        'नाश्ते के बाद Cefuroxime की गोली पूरे 7 दिनों तक समय पर लें।',
        'रोज़ सुबह नाक के स्प्रे का इस्तेमाल करें ताकि सांस आसानी से चले।',
        'तेज़ बुखार आए या दर्द बढ़े तो तुरंत डॉक्टर को दिखाएं।',
      ],
      selfCareGuidance: [
        'दिन में दो बार गुनगुने नमक वाले पानी से नाक साफ करें।',
        'दिन भर में 8 से 10 गिलास गुनगुना पानी या काढ़ा पिएं।',
        'सोते समय सिर के नीचे थोड़ा ऊंचा तकिया रखें।',
      ],
    },
  },
];

export const DEMO_CHECKUPS: CheckupReport[] = [
  {
    id: 'chk_demo_1',
    ownerId: DEMO_UID,
    title: 'October Blood & Sinus Checkup',
    reportDate: '2026-10-18',
    findingsSummary:
      'Infection signs were high with blocked nose and low Vitamin D levels.',
    markersText: 'Infection Cells: High, Swelling Marker: High, Vitamin D: Low, BP: 128/82 Normal',
  },
  {
    id: 'chk_demo_2',
    ownerId: DEMO_UID,
    title: 'November Follow-up Checkup',
    reportDate: '2026-11-22',
    findingsSummary:
      'Sinus swelling improved nicely after regular spray use; Vitamin D slowly rising.',
    markersText: 'Infection Cells: Normal, Swelling Marker: Borderline, Vitamin D: Low, BP: 122/78 Normal',
  },
  {
    id: 'chk_demo_3',
    ownerId: DEMO_UID,
    title: 'December Repeat Lab Checkup',
    reportDate: '2026-12-12',
    findingsSummary:
      'Infection and swelling markers are completely back to normal, and Vitamin D is healthy; morning sugar is slightly high.',
    markersText: 'Infection Cells: Normal, Swelling Marker: Normal, Vitamin D: Normal, Morning Sugar: 106 mg/dL (Slightly High)',
  },
];

export const DEMO_TREND_ANALYSIS: TrendAnalysisResult = {
  overallStatus: 'Improving',
  headline: 'Your sinus swelling and Vitamin D have recovered well; just keep an eye on morning sugar.',
  summary:
    'From October 18 to December 12, your infection and swelling signs returned cleanly to normal and Vitamin D reached a healthy level. Morning fasting sugar crept up slightly to 106 mg/dL, which is easy to manage with evening walks and lighter dinners.',
  markerDeltas: [
    {
      marker: 'Infection Cells (WBC)',
      previousValue: 'High (12.8)',
      latestValue: 'Healthy (7.1)',
      direction: 'Normal',
      interpretation: 'The infection has settled down into the healthy range.',
    },
    {
      marker: 'Swelling Marker (CRP)',
      previousValue: 'High (18 mg/L)',
      latestValue: 'Healthy (3.2 mg/L)',
      direction: 'Normal',
      interpretation: 'Body inflammation dropped down to normal over 8 weeks.',
    },
    {
      marker: 'Vitamin D Level',
      previousValue: 'Low (19 ng/mL)',
      latestValue: 'Healthy (33 ng/mL)',
      direction: 'Normal',
      interpretation: 'Your daily Vitamin D capsule worked well.',
    },
    {
      marker: 'Morning Fasting Sugar',
      previousValue: '94 mg/dL',
      latestValue: '106 mg/dL',
      direction: 'High',
      interpretation: 'Just slightly above normal (100); worth checking again next month.',
    },
  ],
  medicalSuggestions: [
    'Ask your doctor if you can switch Vitamin D to a lighter weekly dose now that levels are healthy.',
    'Check your morning fasting sugar again at your next clinic visit.',
    'Let your doctor know if any morning nose blockage remains.',
  ],
  selfCareSuggestions: [
    'Take a relaxed 15-minute walk after dinner to help morning blood sugar.',
    'Keep drinking plenty of water and aim for steady sleep hours.',
    'Continue gentle warm steam or salt-water nose rinses on dry days.',
  ],
};

export const DEMO_CARE_CONTACTS: CareContact[] = [
  {
    id: 'care_demo_1',
    ownerId: DEMO_UID,
    name: 'Dr. Kavita Nair',
    role: 'Family Doctor',
    phone: '+1 (555) 234-8910',
    notes: 'Riverbend Family Clinic · Mon–Fri 9 AM – 5 PM',
    isPrimary: true,
  },
  {
    id: 'care_demo_2',
    ownerId: DEMO_UID,
    name: 'Arjun Mehta',
    role: 'Family Emergency Contact',
    phone: '+1 (555) 892-3411',
    notes: 'Lives together · Has house key and insurance details',
    isPrimary: true,
  },
];

export function generateSamplePrescriptionDataUrl(): { dataUrl: string; base64: string; mimeType: 'image/png' } {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', base64: '', mimeType: 'image/png' };
  }

  ctx.fillStyle = '#FCFDFC';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#0F766E';
  ctx.fillRect(0, 0, canvas.width, 16);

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

  ctx.fillStyle = '#132320';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Patient: Maya S.   |   Age: 34   |   Date: 15 Dec 2026', 64, 234);

  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('Chief Complaint: Persistent cough, mild evening fever (100.4 F), chest tightness x 4 days.', 64, 280);
  ctx.fillText('Clinical Assessment: Acute Bronchitis (Post-viral airway inflammation)', 64, 318);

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
