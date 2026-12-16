import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bot,
  Camera,
  FileSpreadsheet,
  Globe,
  Home,
  Info,
  PhoneCall,
  Pill,
  UserCircle2,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CareTeamView } from './components/CareTeamView';
import { CheckupTrendsView } from './components/CheckupTrendsView';
import { CreateProfileGate } from './components/CreateProfileGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MedicinesView } from './components/MedicinesView';
import { OverviewView } from './components/OverviewView';
import { PreferencesView } from './components/PreferencesView';
import { PrescriptionScannerView } from './components/PrescriptionScannerView';
import { VcBotView, type BotLanguagePref } from './components/VcBotView';
import {
  DEMO_CARE_CONTACTS,
  DEMO_CHECKUPS,
  DEMO_PRESCRIPTIONS,
  DEMO_PROFILE,
  DEMO_TREND_ANALYSIS,
  DEMO_UID,
  createDemoMedicines,
} from './data/demoSeed';
import {
  auth,
  connectGoogleCalendar,
  deleteCareContactFromFirestore,
  deleteChatThreadFromFirestore,
  deleteCheckupFromFirestore,
  deleteMedicineFromFirestore,
  deletePrescriptionFromFirestore,
  fetchUserCareContacts,
  fetchUserChats,
  fetchUserCheckups,
  fetchUserMedicines,
  fetchUserPrescriptions,
  getCalendarAccessToken,
  loadOrCreateUserProfile,
  saveCareContactToFirestore,
  saveChatThreadToFirestore,
  saveCheckupToFirestore,
  saveMedicineToFirestore,
  savePrescriptionToFirestore,
  saveUserProfile,
  signInWithGoogle,
  signOutAccount,
  toggleMedicineTakenInFirestore,
  updateMedicineCalendarEventInFirestore,
  updatePrescriptionRefinementInFirestore,
} from './lib/firebase';
import {
  CalendarAuthExpiredError,
  createDailyMedicineCalendarEvent,
} from './lib/googleCalendar';
import {
  deletePasswordCareContact,
  deletePasswordChatThread,
  deletePasswordCheckup,
  deletePasswordMedicine,
  deletePasswordPrescription,
  fetchPasswordSession,
  refinePasswordPrescription,
  savePasswordCareContact,
  savePasswordChatThread,
  savePasswordCheckup,
  savePasswordMedicine,
  savePasswordPrescription,
  savePasswordProfile,
  sendWelcomeEmailApi,
  signInWithPasswordApi,
  signOutPasswordApi,
  signUpWithPasswordApi,
  togglePasswordMedicine,
  updatePasswordMedicineCalendar,
  type ServerWorkspaceData,
} from './lib/passwordAuth';
import type {
  AppTab,
  CareContact,
  ChatMessage,
  ChatThread,
  CheckupReport,
  ExtractedMedicineDraft,
  MedicineItem,
  PrescriptionRecord,
  TrendAnalysisResult,
  UserProfile,
} from './types/health';
import { getTodayIsoDate, isMedicineTakenForDate, makeSafeId } from './utils/healthLogic';
import {
  SITE_STRINGS,
  loadStoredAppLanguage,
  saveStoredAppLanguage,
  type AppLanguage,
} from './utils/i18n';

const DEMO_STORAGE_KEY = 'velacare_demo_workspace_v3';

interface DemoWorkspaceState {
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  contacts: CareContact[];
  chats: ChatThread[];
  trendAnalysis: TrendAnalysisResult | null;
}

interface ServerUser {
  uid: string;
  email: string;
}

function createFreshOnboardingDemoWorkspace(): DemoWorkspaceState {
  return {
    profile: {
      uid: DEMO_UID,
      firstName: '',
      surname: '',
      preferredName: '',
      email: 'new.user@velacare.app',
      age: '',
      dob: '',
      weight: '',
      height: '',
      bloodGroup: '',
      symptoms: '',
      allergies: '',
      conditions: '',
      sosNote: 'Please bring my current medicine list and check my allergies.',
      profileCompleted: false,
    },
    prescriptions: DEMO_PRESCRIPTIONS,
    checkups: DEMO_CHECKUPS,
    medicines: createDemoMedicines(),
    contacts: DEMO_CARE_CONTACTS,
    chats: [],
    trendAnalysis: DEMO_TREND_ANALYSIS,
  };
}

function loadDemoWorkspace(): DemoWorkspaceState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoWorkspaceState>;
      if (parsed?.profile) {
        return {
          profile: parsed.profile,
          prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : DEMO_PRESCRIPTIONS,
          checkups: Array.isArray(parsed.checkups) ? parsed.checkups : DEMO_CHECKUPS,
          medicines: Array.isArray(parsed.medicines) ? parsed.medicines : createDemoMedicines(),
          contacts: Array.isArray(parsed.contacts) ? parsed.contacts : DEMO_CARE_CONTACTS,
          chats: Array.isArray(parsed.chats) ? parsed.chats : [],
          trendAnalysis: parsed.trendAnalysis ?? DEMO_TREND_ANALYSIS,
        };
      }
    }
  } catch {
    // ignore corrupted localStorage
  }
  return {
    profile: { ...DEMO_PROFILE },
    prescriptions: DEMO_PRESCRIPTIONS,
    checkups: DEMO_CHECKUPS,
    medicines: createDemoMedicines(),
    contacts: DEMO_CARE_CONTACTS,
    chats: [],
    trendAnalysis: DEMO_TREND_ANALYSIS,
  };
}

function saveDemoWorkspace(state: DemoWorkspaceState): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function buildVcBotHealthContext(params: {
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
}): string {
  const { profile, prescriptions, checkups, medicines } = params;
  const sections: string[] = [];

  const profileBits = [
    `Name: ${[profile.firstName, profile.surname].filter(Boolean).join(' ') || profile.preferredName}`,
    profile.age ? `Age: ${profile.age}` : '',
    profile.bloodGroup ? `Blood Group: ${profile.bloodGroup}` : '',
    profile.weight ? `Weight: ${profile.weight}` : '',
    profile.height ? `Height: ${profile.height}` : '',
    profile.allergies ? `Allergies: ${profile.allergies}` : '',
    profile.symptoms ? `Current Symptoms: ${profile.symptoms}` : '',
    profile.conditions ? `Ongoing Focus: ${profile.conditions}` : '',
  ].filter(Boolean);
  sections.push(`Profile: ${profileBits.join(' | ')}`);

  if (medicines.length > 0) {
    sections.push(
      `Current Medicines:\n${medicines
        .map(
          (m) =>
            `- ${m.name} (${m.dosageQuantity}) at ${m.scheduledTime || m.timingSlot}, ${m.mealInstruction || 'anytime'}${m.notes ? ` — Note: ${m.notes}` : ''}`,
        )
        .join('\n')}`,
    );
  }

  if (prescriptions.length > 0) {
    sections.push(
      `Saved Prescriptions:\n${prescriptions
        .slice(0, 4)
        .map((p) => `- ${p.recordedDate} (${p.conditionName}): ${p.diagnosisSummary}`)
        .join('\n')}`,
    );
  }

  if (checkups.length > 0) {
    sections.push(
      `Checkup Reports:\n${checkups
        .slice(-6)
        .map((c) => `- ${c.reportDate} ${c.title}: ${c.findingsSummary} [${c.markersText}]`)
        .join('\n')}`,
    );
  }

  return sections.join('\n\n');
}

function WorkspaceApp() {
  const [appLanguage, setAppLanguageState] = useState<AppLanguage>(() => loadStoredAppLanguage());
  const setAppLanguage = useCallback((lang: AppLanguage) => {
    setAppLanguageState(lang);
    saveStoredAppLanguage(lang);
  }, []);

  const [firebaseInitDone, setFirebaseInitDone] = useState(false);
  const [serverSessionInitDone, setServerSessionInitDone] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [serverUser, setServerUser] = useState<ServerUser | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') === '1';
    }
    return false;
  });

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [dataLoading, setDataLoading] = useState(false);
  const [calendarConnected, setCalendarConnected] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(DEMO_PROFILE);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [checkups, setCheckups] = useState<CheckupReport[]>([]);
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [contacts, setContacts] = useState<CareContact[]>([]);
  const [savedChats, setSavedChats] = useState<ChatThread[]>([]);
  const [trendAnalysis, setTrendAnalysis] = useState<TrendAnalysisResult | null>(null);

  // Lifted VC Bot session state: survives tab switches & background requests, resets ONLY when site closes/reloads!
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);
  const [vcDraftThreadId, setVcDraftThreadId] = useState<string>(() => makeSafeId('chat'));
  const [vcDraftMessages, setVcDraftMessages] = useState<ChatMessage[]>([]);
  const [vcInputText, setVcInputText] = useState('');
  const [vcSending, setVcSending] = useState(false);
  const [vcChatError, setVcChatError] = useState<string | null>(null);
  const [vcLangPref, setVcLangPref] = useState<BotLanguagePref>('auto');

  const hasHadFirebaseUser = useRef(false);

  const resetVcDraftSession = useCallback(() => {
    setActiveChatThreadId(null);
    setVcDraftThreadId(makeSafeId('chat'));
    setVcDraftMessages([]);
    setVcInputText('');
    setVcSending(false);
    setVcChatError(null);
  }, []);

  const applyServerWorkspace = useCallback(
    (uid: string, email: string, workspace: ServerWorkspaceData) => {
      setServerUser({ uid, email });
      setIsDemoMode(false);
      setCalendarConnected(false);
      setAuthError(null);
      setProfile(workspace.profile);
      setPrescriptions(workspace.prescriptions);
      setCheckups(workspace.checkups);
      setMedicines(workspace.medicines);
      setContacts(workspace.careContacts);
      setSavedChats(Array.isArray(workspace.chats) ? workspace.chats : []);
      resetVcDraftSession();
      setTrendAnalysis(null);
      setActiveTab('home');
    },
    [resetVcDraftSession],
  );

  const hydrateFirebaseUser = useCallback(
    async (user: User) => {
      setDataLoading(true);
      setAuthError(null);
      setCalendarConnected(Boolean(getCalendarAccessToken()));
      try {
        const prof = await loadOrCreateUserProfile(user);
        setProfile(prof);

        const [rxList, chkList, medList, careList, chatList] = await Promise.all([
          fetchUserPrescriptions(user.uid),
          fetchUserCheckups(user.uid),
          fetchUserMedicines(user.uid),
          fetchUserCareContacts(user.uid),
          fetchUserChats(user.uid),
        ]);
        setPrescriptions(rxList);
        setCheckups(chkList);
        setMedicines(medList);
        setContacts(careList);
        setSavedChats(chatList);
        resetVcDraftSession();
        setTrendAnalysis(null);
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to load your health workspace.',
        );
      } finally {
        setDataLoading(false);
      }
    },
    [resetVcDraftSession],
  );

  useEffect(() => {
    let active = true;
    fetchPasswordSession()
      .then((session) => {
        if (!active) return;
        if (session.authenticated && session.uid && session.workspace) {
          applyServerWorkspace(session.uid, session.email || session.workspace.profile.email, session.workspace);
        }
      })
      .catch(() => {
        // ignore network check failures during startup
      })
      .finally(() => {
        if (active) setServerSessionInitDone(true);
      });
    return () => {
      active = false;
    };
  }, [applyServerWorkspace]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        hasHadFirebaseUser.current = true;
        setServerUser(null);
        setIsDemoMode(false);
        await hydrateFirebaseUser(user);
      } else if (hasHadFirebaseUser.current) {
        hasHadFirebaseUser.current = false;
        setCalendarConnected(false);
        setPrescriptions([]);
        setCheckups([]);
        setMedicines([]);
        setContacts([]);
        setSavedChats([]);
        resetVcDraftSession();
        setTrendAnalysis(null);
      }
      setFirebaseInitDone(true);
    });
    return unsub;
  }, [hydrateFirebaseUser, resetVcDraftSession]);

  const isAuthenticated = Boolean(firebaseUser || serverUser);

  useEffect(() => {
    if (isDemoMode && !isAuthenticated) {
      const demo = loadDemoWorkspace();
      setProfile(demo.profile);
      setPrescriptions(demo.prescriptions);
      setCheckups(demo.checkups);
      setMedicines(demo.medicines);
      setContacts(demo.contacts);
      setSavedChats(demo.chats);
      resetVcDraftSession();
      setTrendAnalysis(demo.trendAnalysis);
    }
  }, [isDemoMode, isAuthenticated, resetVcDraftSession]);

  const persistDemoIfActive = (next: Partial<DemoWorkspaceState>) => {
    if (!isDemoMode || isAuthenticated) return;
    saveDemoWorkspace({
      profile: next.profile ?? profile,
      prescriptions: next.prescriptions ?? prescriptions,
      checkups: next.checkups ?? checkups,
      medicines: next.medicines ?? medicines,
      contacts: next.contacts ?? contacts,
      chats: next.chats ?? savedChats,
      trendAnalysis: next.trendAnalysis !== undefined ? next.trendAnalysis : trendAnalysis,
    });
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    setWorkspaceNotice(null);
    try {
      await signInWithGoogle();
      setCalendarConnected(Boolean(getCalendarAccessToken()));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasswordAuth = async (
    mode: 'signin' | 'signup',
    loginId: string,
    password: string,
  ) => {
    setAuthError(null);
    setWorkspaceNotice(null);
    const trimmedLogin = loginId.trim();

    const res =
      mode === 'signup'
        ? await signUpWithPasswordApi(trimmedLogin, password)
        : await signInWithPasswordApi(trimmedLogin, password);

    applyServerWorkspace(res.uid, res.email, res.workspace);
    if (mode === 'signup') {
      if (res.welcomeEmailSent) {
        setWorkspaceNotice(`Welcome email sent to ${res.email}.`);
      } else if (res.welcomeEmailNote) {
        setWorkspaceNotice(res.welcomeEmailNote);
      }
    }
  };

  const handleEnterDemo = (mode: 'existing' | 'new') => {
    const demo =
      mode === 'new'
        ? createFreshOnboardingDemoWorkspace()
        : {
            ...loadDemoWorkspace(),
            profile: { ...loadDemoWorkspace().profile, profileCompleted: true },
          };
    saveDemoWorkspace(demo);
    setProfile(demo.profile);
    setPrescriptions(demo.prescriptions);
    setCheckups(demo.checkups);
    setMedicines(demo.medicines);
    setContacts(demo.contacts);
    setSavedChats(demo.chats);
    resetVcDraftSession();
    setTrendAnalysis(demo.trendAnalysis);
    setIsDemoMode(true);
    setCalendarConnected(false);
    setActiveTab('home');
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOutAccount();
    }
    if (serverUser) {
      await signOutPasswordApi().catch(() => undefined);
      setServerUser(null);
      setPrescriptions([]);
      setCheckups([]);
      setMedicines([]);
      setContacts([]);
      setSavedChats([]);
      resetVcDraftSession();
      setTrendAnalysis(null);
    }
    setIsDemoMode(false);
    setCalendarConnected(false);
    setAuthError(null);
    setWorkspaceNotice(null);
    setActiveTab('home');
  };

  const currentUid = firebaseUser?.uid ?? serverUser?.uid ?? DEMO_UID;
  const isGoogleUser = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'google.com'),
  );
  const isPasswordAccount = Boolean(serverUser);

  const handleCompleteOnboarding = async (completed: UserProfile) => {
    if (firebaseUser) {
      const saved = await saveUserProfile(
        firebaseUser.uid,
        { ...completed, profileCompleted: true },
        true,
      );
      setProfile(saved);
      if (saved.email && saved.email.includes('@')) {
        void sendWelcomeEmailApi(saved.email, saved.preferredName || saved.firstName)
          .then((r) => {
            if (r.sent) {
              setWorkspaceNotice(`Welcome email sent to ${saved.email}.`);
            }
          })
          .catch(() => undefined);
      }
    } else if (serverUser) {
      const saved = await savePasswordProfile(
        { ...completed, uid: serverUser.uid, profileCompleted: true },
        true,
      );
      setProfile(saved);
    } else {
      const next = { ...completed, profileCompleted: true };
      setProfile(next);
      persistDemoIfActive({ profile: next });
    }
    setActiveTab('home');
  };

  const handleSaveProfile = async (updated: UserProfile) => {
    if (firebaseUser) {
      const saved = await saveUserProfile(
        firebaseUser.uid,
        { ...updated, profileCompleted: true },
        false,
      );
      setProfile(saved);
    } else if (serverUser) {
      const saved = await savePasswordProfile(
        { ...updated, uid: serverUser.uid, profileCompleted: true },
        false,
      );
      setProfile(saved);
    } else {
      const next = { ...updated, profileCompleted: true };
      setProfile(next);
      persistDemoIfActive({ profile: next });
    }
  };

  const handleSavePrescription = async (record: PrescriptionRecord) => {
    if (firebaseUser) {
      const saved = await savePrescriptionToFirestore(firebaseUser.uid, record);
      const withExtras: PrescriptionRecord = {
        ...saved,
        extractedMedicines: record.extractedMedicines,
        hindiTranslation: record.hindiTranslation,
      };
      setPrescriptions((prev) => [withExtras, ...prev]);
    } else if (serverUser) {
      const saved = await savePasswordPrescription({ ...record, ownerId: serverUser.uid });
      setPrescriptions((prev) => [saved, ...prev]);
    } else {
      const next = [record, ...prescriptions];
      setPrescriptions(next);
      persistDemoIfActive({ prescriptions: next });
    }
  };

  const handleUpdateRefinement = async (
    id: string,
    answeredSymptoms: string,
    refinedAdvice: string,
  ) => {
    if (firebaseUser) {
      await updatePrescriptionRefinementInFirestore(firebaseUser.uid, id, answeredSymptoms, refinedAdvice);
    } else if (serverUser) {
      await refinePasswordPrescription(id, answeredSymptoms, refinedAdvice);
    }
    const next = prescriptions.map((p) =>
      p.id === id ? { ...p, answeredSymptoms, refinedAdvice } : p,
    );
    setPrescriptions(next);
    persistDemoIfActive({ prescriptions: next });
  };

  const handleDeletePrescription = async (id: string) => {
    if (firebaseUser) {
      await deletePrescriptionFromFirestore(firebaseUser.uid, id);
    } else if (serverUser) {
      await deletePasswordPrescription(id);
    }
    const next = prescriptions.filter((p) => p.id !== id);
    setPrescriptions(next);
    persistDemoIfActive({ prescriptions: next });
  };

  const handleAddCheckup = async (report: CheckupReport) => {
    if (firebaseUser) {
      const saved = await saveCheckupToFirestore(firebaseUser.uid, report);
      setCheckups((prev) => [saved, ...prev]);
    } else if (serverUser) {
      const saved = await savePasswordCheckup({ ...report, ownerId: serverUser.uid });
      setCheckups((prev) => [saved, ...prev]);
    } else {
      const next = [report, ...checkups];
      setCheckups(next);
      persistDemoIfActive({ checkups: next });
    }
  };

  const handleDeleteCheckup = async (id: string) => {
    if (firebaseUser) {
      await deleteCheckupFromFirestore(firebaseUser.uid, id);
    } else if (serverUser) {
      await deletePasswordCheckup(id);
    }
    const next = checkups.filter((c) => c.id !== id);
    setCheckups(next);
    persistDemoIfActive({ checkups: next });
  };

  const handleAddMedicine = async (item: MedicineItem): Promise<MedicineItem> => {
    if (firebaseUser) {
      const saved = await saveMedicineToFirestore(firebaseUser.uid, item);
      setMedicines((prev) => [...prev, saved]);
      return saved;
    } else if (serverUser) {
      const saved = await savePasswordMedicine({ ...item, ownerId: serverUser.uid });
      setMedicines((prev) => [...prev, saved]);
      return saved;
    } else {
      const next = [...medicines, item];
      setMedicines(next);
      persistDemoIfActive({ medicines: next });
      return item;
    }
  };

  const handleAddExtractedMedicines = async (drafts: ExtractedMedicineDraft[]) => {
    const newItems: MedicineItem[] = drafts.map((d) => ({
      id: makeSafeId('med'),
      ownerId: currentUid,
      name: d.name,
      dosageQuantity: d.dosageQuantity,
      timingSlot: d.timingSlot,
      scheduledTime: d.scheduledTime,
      mealInstruction: d.mealInstruction,
      notes: d.notes,
      takenToday: false,
      lastTakenDate: '',
    }));

    if (firebaseUser) {
      const savedItems: MedicineItem[] = [];
      for (const item of newItems) {
        savedItems.push(await saveMedicineToFirestore(firebaseUser.uid, item));
      }
      setMedicines((prev) => [...prev, ...savedItems]);
    } else if (serverUser) {
      const savedItems: MedicineItem[] = [];
      for (const item of newItems) {
        savedItems.push(await savePasswordMedicine({ ...item, ownerId: serverUser.uid }));
      }
      setMedicines((prev) => [...prev, ...savedItems]);
    } else {
      const next = [...medicines, ...newItems];
      setMedicines(next);
      persistDemoIfActive({ medicines: next });
    }
  };

  const handleToggleMedicine = async (medicineId: string) => {
    const target = medicines.find((m) => m.id === medicineId);
    if (!target) return;
    const todayIso = getTodayIsoDate();
    const currentlyTaken = isMedicineTakenForDate(target, todayIso);
    const nextTaken = !currentlyTaken;
    const nextDate = nextTaken ? todayIso : '';

    if (firebaseUser) {
      await toggleMedicineTakenInFirestore(firebaseUser.uid, medicineId, nextTaken, nextDate);
    } else if (serverUser) {
      await togglePasswordMedicine(medicineId, nextTaken, nextDate);
    }
    const next = medicines.map((m) =>
      m.id === medicineId ? { ...m, takenToday: nextTaken, lastTakenDate: nextDate } : m,
    );
    setMedicines(next);
    persistDemoIfActive({ medicines: next });
  };

  const handleDeleteMedicine = async (medicineId: string) => {
    if (firebaseUser) {
      await deleteMedicineFromFirestore(firebaseUser.uid, medicineId);
    } else if (serverUser) {
      await deletePasswordMedicine(medicineId);
    }
    const next = medicines.filter((m) => m.id !== medicineId);
    setMedicines(next);
    persistDemoIfActive({ medicines: next });
  };

  const handleConnectCalendar = async (): Promise<string | null> => {
    if (!firebaseUser || !isGoogleUser) {
      throw new Error('Sign in with Google to connect Google Calendar reminders.');
    }
    const token = await connectGoogleCalendar();
    setCalendarConnected(Boolean(token));
    return token;
  };

  const handleSyncMedicineToCalendar = async (med: MedicineItem): Promise<void> => {
    if (!firebaseUser || !isGoogleUser) {
      throw new Error('Sign in with Google to schedule Google Calendar reminders.');
    }
    let token = getCalendarAccessToken();
    if (!token) {
      token = await connectGoogleCalendar();
      setCalendarConnected(Boolean(token));
    }

    try {
      const created = await createDailyMedicineCalendarEvent(token, med);
      await updateMedicineCalendarEventInFirestore(firebaseUser.uid, med.id, created.eventId);
      setMedicines((prev) =>
        prev.map((m) => (m.id === med.id ? { ...m, calendarEventId: created.eventId } : m)),
      );
    } catch (err) {
      if (err instanceof CalendarAuthExpiredError) {
        setCalendarConnected(false);
      }
      if (serverUser) {
        await updatePasswordMedicineCalendar(med.id, '').catch(() => undefined);
      }
      throw err;
    }
  };

  const handleAddContact = async (contact: CareContact) => {
    if (firebaseUser) {
      const saved = await saveCareContactToFirestore(firebaseUser.uid, contact);
      setContacts((prev) => [...prev, saved]);
    } else if (serverUser) {
      const saved = await savePasswordCareContact({ ...contact, ownerId: serverUser.uid });
      setContacts((prev) => [...prev, saved]);
    } else {
      const next = [...contacts, contact];
      setContacts(next);
      persistDemoIfActive({ contacts: next });
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    if (firebaseUser) {
      await deleteCareContactFromFirestore(firebaseUser.uid, contactId);
    } else if (serverUser) {
      await deletePasswordCareContact(contactId);
    }
    const next = contacts.filter((c) => c.id !== contactId);
    setContacts(next);
    persistDemoIfActive({ contacts: next });
  };

  const handleSaveChatThread = async (thread: ChatThread) => {
    let persisted = thread;
    const isExisting = savedChats.some((c) => c.id === thread.id);
    if (firebaseUser) {
      persisted = await saveChatThreadToFirestore(firebaseUser.uid, thread, isExisting);
    } else if (serverUser) {
      persisted = await savePasswordChatThread({ ...thread, ownerId: serverUser.uid });
    }
    const next = [persisted, ...savedChats.filter((c) => c.id !== persisted.id)].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
    setSavedChats(next);
    setActiveChatThreadId(persisted.id);
    persistDemoIfActive({ chats: next });
  };

  const handleSendVcBotMessage = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || vcSending) return;

    setVcChatError(null);
    setVcSending(true);
    setVcInputText('');

    const activeSaved = activeChatThreadId
      ? savedChats.find((c) => c.id === activeChatThreadId) ?? null
      : null;

    const currentHistory = activeSaved ? activeSaved.messages : vcDraftMessages;
    const userMsg: ChatMessage = {
      id: makeSafeId('msg'),
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
      language: /[\u0900-\u097F]/.test(trimmed) || vcLangPref === 'hi' ? 'hi' : 'en',
    };

    const optimisticMessages = [...currentHistory, userMsg];
    if (!activeSaved) {
      setVcDraftMessages(optimisticMessages);
    }

    try {
      const healthContext = buildVcBotHealthContext({
        profile,
        prescriptions,
        checkups,
        medicines,
      });

      const effectivePref: BotLanguagePref =
        vcLangPref !== 'auto' ? vcLangPref : appLanguage === 'hi' ? 'hi' : 'auto';

      const res = await fetch('/api/vc-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          healthContext,
          history: currentHistory.slice(-8),
          preferredLanguage: effectivePref,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'VC Bot could not reply right now.');
      }

      const botMsg: ChatMessage = {
        id: makeSafeId('msg'),
        role: 'assistant',
        text: String(data.reply || ''),
        createdAt: new Date().toISOString(),
        language: data.language === 'hi' ? 'hi' : 'en',
      };

      const completedMessages = [...optimisticMessages, botMsg];
      const threadId = activeSaved ? activeSaved.id : vcDraftThreadId;
      const threadTitle =
        activeSaved?.title ||
        (typeof data.suggestedTitle === 'string' && data.suggestedTitle.trim()
          ? data.suggestedTitle.trim().slice(0, 90)
          : trimmed.slice(0, 72));

      const nextThread: ChatThread = {
        id: threadId,
        ownerId: currentUid,
        title: threadTitle,
        updatedAt: new Date().toISOString(),
        messages: completedMessages,
      };

      await handleSaveChatThread(nextThread);
      setActiveChatThreadId(threadId);
      setVcDraftMessages([]);
    } catch (err) {
      setVcChatError(err instanceof Error ? err.message : 'Unable to get an answer right now.');
    } finally {
      setVcSending(false);
    }
  };

  const handleDeleteChatThread = async (threadId: string) => {
    if (firebaseUser) {
      await deleteChatThreadFromFirestore(firebaseUser.uid, threadId);
    } else if (serverUser) {
      await deletePasswordChatThread(threadId);
    }
    const next = savedChats.filter((c) => c.id !== threadId);
    setSavedChats(next);
    if (activeChatThreadId === threadId) {
      resetVcDraftSession();
    }
    persistDemoIfActive({ chats: next });
  };

  const handleSetTrendAnalysis = (result: TrendAnalysisResult) => {
    setTrendAnalysis(result);
    persistDemoIfActive({ trendAnalysis: result });
  };

  const site = SITE_STRINGS[appLanguage];
  const navItems: Array<{ id: AppTab; label: string; mobileLabel: string; icon: typeof Home }> = [
    { id: 'home', label: site.nav.home, mobileLabel: site.nav.home, icon: Home },
    { id: 'vcbo', label: site.nav.vcbot, mobileLabel: site.nav.vcbotMobile, icon: Bot },
    { id: 'scanner', label: site.nav.explainer, mobileLabel: site.nav.explainerMobile, icon: Camera },
    { id: 'trends', label: site.nav.trends, mobileLabel: site.nav.trends, icon: FileSpreadsheet },
    { id: 'medicines', label: site.nav.medicines, mobileLabel: site.nav.medicinesMobile, icon: Pill },
    { id: 'care', label: site.nav.care, mobileLabel: site.nav.careMobile, icon: PhoneCall },
  ];

  if (!firebaseInitDone || !serverSessionInitDone) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl px-8 py-6 text-sm text-[#CBE7E3]">
          {site.loadingSpace}
        </div>
      </div>
    );
  }

  if (!isAuthenticated && !isDemoMode) {
    return (
      <AuthGate
        appLanguage={appLanguage}
        onChangeAppLanguage={setAppLanguage}
        onGoogleSignIn={handleGoogleSignIn}
        onPasswordAuth={handlePasswordAuth}
        onEnterDemo={handleEnterDemo}
        authLoading={authLoading}
        authError={authError}
      />
    );
  }

  if (dataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#CBE7E3]">
          {site.loadingWorkspace}
        </div>
      </div>
    );
  }

  if (!profile.profileCompleted) {
    return (
      <CreateProfileGate
        appLanguage={appLanguage}
        onChangeAppLanguage={setAppLanguage}
        initialProfile={profile}
        isDemoMode={isDemoMode && !isAuthenticated}
        onCompleteProfile={handleCompleteOnboarding}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col pb-24 md:pb-10">
      {/* Dark iPhone-style Liquid Glass Top Bar */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#07191F]/80 border-b border-white/12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 md:h-[72px] flex items-center justify-between gap-3">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-xl font-bold tracking-tight text-[#5EEAD4] whitespace-nowrap shrink-0 font-display cursor-pointer"
          >
            VelaCare
          </button>

          {/* Zone 2: Liquid Glass Floating Pill Strip */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1 p-1.5 rounded-full liquid-glass-tabs"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'liquid-glass-tab-active'
                      : 'text-[#CBE7E3] hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Toggle + Profile Button */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={site.langToggle.label}
              className="liquid-glass-tabs inline-flex items-center p-1 rounded-full"
            >
              <Globe className="w-3.5 h-3.5 text-[#5EEAD4] ml-1.5 mr-1 hidden sm:block" />
              <button
                type="button"
                data-testid="lang-en-btn"
                onClick={() => setAppLanguage('en')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  appLanguage === 'en' ? 'liquid-glass-tab-active' : 'text-[#CBE7E3] hover:text-white'
                }`}
              >
                {site.langToggle.en}
              </button>
              <button
                type="button"
                data-testid="lang-hi-btn"
                onClick={() => setAppLanguage('hi')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  appLanguage === 'hi' ? 'liquid-glass-tab-active' : 'text-[#CBE7E3] hover:text-white'
                }`}
              >
                {site.langToggle.hi}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('preferences')}
              aria-label="Open preferences and profile"
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                activeTab === 'preferences'
                  ? 'liquid-glass-tab-active'
                  : 'liquid-glass-tabs text-[#F0FDFA] hover:bg-white/15'
              }`}
            >
              <UserCircle2 className="w-4 h-4 text-[#5EEAD4]" />
              <span className="max-w-[96px] truncate">
                {profile.preferredName || profile.firstName || site.nav.profileFallback}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-7">
        {authError && (
          <div role="alert" className="mb-5 p-4 rounded-2xl bg-[#4C0519]/80 border border-[#FB7185]/35 text-xs text-[#FECDD3]">
            {authError}
          </div>
        )}

        {workspaceNotice && (
          <div className="mb-5 p-4 rounded-2xl glass-card-teal text-xs text-[#A7F3D0] flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0 text-[#5EEAD4]" />
              {workspaceNotice}
            </span>
            <button
              type="button"
              onClick={() => setWorkspaceNotice(null)}
              aria-label="Dismiss notice"
              className="text-[#CBE7E3] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'home' && (
          <OverviewView
            appLanguage={appLanguage}
            profile={profile}
            prescriptions={prescriptions}
            checkups={checkups}
            medicines={medicines}
            contacts={contacts}
            trendAnalysis={trendAnalysis}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === 'vcbo' && (
          <VcBotView
            appLanguage={appLanguage}
            profile={profile}
            prescriptions={prescriptions}
            checkups={checkups}
            medicines={medicines}
            savedChats={savedChats}
            activeThreadId={activeChatThreadId}
            draftMessages={vcDraftMessages}
            inputText={vcInputText}
            sending={vcSending}
            chatError={vcChatError}
            languagePref={vcLangPref}
            onChangeLanguagePref={setVcLangPref}
            onChangeInputText={setVcInputText}
            onSelectThread={(id) => {
              setVcChatError(null);
              setActiveChatThreadId(id);
            }}
            onStartNewChat={resetVcDraftSession}
            onSendMessage={handleSendVcBotMessage}
            onDeleteThread={handleDeleteChatThread}
          />
        )}
        {activeTab === 'scanner' && (
          <PrescriptionScannerView
            uid={currentUid}
            appLanguage={appLanguage}
            profile={profile}
            prescriptions={prescriptions}
            onSavePrescription={handleSavePrescription}
            onUpdateRefinement={handleUpdateRefinement}
            onDeletePrescription={handleDeletePrescription}
            onAddExtractedMedicines={handleAddExtractedMedicines}
            onOpenVcBot={() => setActiveTab('vcbo')}
          />
        )}
        {activeTab === 'trends' && (
          <CheckupTrendsView
            uid={currentUid}
            appLanguage={appLanguage}
            profile={profile}
            checkups={checkups}
            trendAnalysis={trendAnalysis}
            onAddCheckup={handleAddCheckup}
            onDeleteCheckup={handleDeleteCheckup}
            onSetTrendAnalysis={handleSetTrendAnalysis}
          />
        )}
        {activeTab === 'medicines' && (
          <MedicinesView
            uid={currentUid}
            appLanguage={appLanguage}
            medicines={medicines}
            isGoogleUser={isGoogleUser}
            calendarConnected={calendarConnected}
            onConnectCalendar={handleConnectCalendar}
            onAddMedicine={handleAddMedicine}
            onSyncMedicineToCalendar={handleSyncMedicineToCalendar}
            onToggleTaken={handleToggleMedicine}
            onDeleteMedicine={handleDeleteMedicine}
          />
        )}
        {activeTab === 'care' && (
          <CareTeamView
            uid={currentUid}
            appLanguage={appLanguage}
            profile={profile}
            contacts={contacts}
            medicines={medicines}
            latestPrescription={prescriptions[0]}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
          />
        )}
        {activeTab === 'preferences' && (
          <PreferencesView
            appLanguage={appLanguage}
            onChangeAppLanguage={setAppLanguage}
            profile={profile}
            isDemoMode={isDemoMode && !isAuthenticated}
            isPasswordAccount={isPasswordAccount}
            isGoogleUser={isGoogleUser}
            calendarConnected={calendarConnected}
            onConnectCalendar={handleConnectCalendar}
            onSaveProfile={handleSaveProfile}
            onSignOut={handleSignOut}
            onUpgradeToGoogleSignIn={handleGoogleSignIn}
          />
        )}
      </main>

      {/* Mobile Dark Liquid Glass Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 liquid-glass-dock grid grid-cols-6 items-center px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl mx-0.5 text-[10px] font-semibold cursor-pointer transition-all ${
                active ? 'liquid-glass-tab-active' : 'text-[#CBE7E3]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[54px]">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
