import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bot,
  Camera,
  FileSpreadsheet,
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
import { VcBotView } from './components/VcBotView';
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
  ChatThread,
  CheckupReport,
  ExtractedMedicineDraft,
  MedicineItem,
  PrescriptionRecord,
  TrendAnalysisResult,
  UserProfile,
} from './types/health';
import { getTodayIsoDate, isMedicineTakenForDate, makeSafeId } from './utils/healthLogic';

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

const NAV_ITEMS: Array<{ id: AppTab; label: string; mobileLabel: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { id: 'vcbo', label: 'VC Bo', mobileLabel: 'VC Bo', icon: Bot },
  { id: 'scanner', label: 'Explainer', mobileLabel: 'Explain', icon: Camera },
  { id: 'trends', label: 'Trends', mobileLabel: 'Trends', icon: FileSpreadsheet },
  { id: 'medicines', label: 'Medicines', mobileLabel: 'Meds', icon: Pill },
  { id: 'care', label: 'Care Team', mobileLabel: 'Care', icon: PhoneCall },
];

function WorkspaceApp() {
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
  // Always start a blank active chat on load/refresh; past chats stay in History.
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);
  const [trendAnalysis, setTrendAnalysis] = useState<TrendAnalysisResult | null>(null);

  const hasHadFirebaseUser = useRef(false);

  const applyServerWorkspace = useCallback((uid: string, email: string, workspace: ServerWorkspaceData) => {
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
    setActiveChatThreadId(null);
    setTrendAnalysis(null);
    setActiveTab('home');
  }, []);

  const hydrateFirebaseUser = useCallback(async (user: User) => {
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
      setActiveChatThreadId(null);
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
  }, []);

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
        setActiveChatThreadId(null);
        setTrendAnalysis(null);
      }
      setFirebaseInitDone(true);
    });
    return unsub;
  }, [hydrateFirebaseUser]);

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
      setActiveChatThreadId(null);
      setTrendAnalysis(demo.trendAnalysis);
    }
  }, [isDemoMode, isAuthenticated]);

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
    setActiveChatThreadId(null);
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
      setActiveChatThreadId(null);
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
    if (firebaseUser) {
      persisted = await saveChatThreadToFirestore(firebaseUser.uid, thread);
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

  const handleDeleteChatThread = async (threadId: string) => {
    if (firebaseUser) {
      await deleteChatThreadFromFirestore(firebaseUser.uid, threadId);
    } else if (serverUser) {
      await deletePasswordChatThread(threadId);
    }
    const next = savedChats.filter((c) => c.id !== threadId);
    setSavedChats(next);
    if (activeChatThreadId === threadId) {
      setActiveChatThreadId(null);
    }
    persistDemoIfActive({ chats: next });
  };

  const handleSetTrendAnalysis = (result: TrendAnalysisResult) => {
    setTrendAnalysis(result);
    persistDemoIfActive({ trendAnalysis: result });
  };

  if (!firebaseInitDone || !serverSessionInitDone) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl px-8 py-6 text-sm text-[#47605C]">
          Opening your VelaCare space...
        </div>
      </div>
    );
  }

  if (!isAuthenticated && !isDemoMode) {
    return (
      <AuthGate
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
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#47605C]">
          Loading your health reports, medicines, and chats...
        </div>
      </div>
    );
  }

  if (!profile.profileCompleted) {
    return (
      <CreateProfileGate
        initialProfile={profile}
        isDemoMode={isDemoMode && !isAuthenticated}
        onCompleteProfile={handleCompleteOnboarding}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col pb-24 md:pb-10">
      {/* 3-Zone Top Bar with iPhone-style Liquid Glass Tabs */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-white/55 border-b border-white/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 md:h-[72px] flex items-center justify-between gap-4">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-xl font-bold tracking-tight text-[#0C4F48] whitespace-nowrap shrink-0 font-display cursor-pointer"
          >
            VelaCare
          </button>

          {/* Zone 2: iPhone Liquid Glass Floating Pill Strip */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1 p-1.5 rounded-full liquid-glass-tabs"
          >
            {NAV_ITEMS.map((item) => {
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
                      : 'text-[#47605C] hover:text-[#102421] hover:bg-white/55'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Profile & Preferences Action */}
          <button
            type="button"
            onClick={() => setActiveTab('preferences')}
            aria-label="Open preferences and profile"
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'preferences'
                ? 'bg-[#0C4F48] text-white shadow-sm'
                : 'liquid-glass-tabs text-[#102421] hover:bg-white/90'
            }`}
          >
            <UserCircle2 className="w-4 h-4" />
            <span className="max-w-[110px] truncate">{profile.preferredName || profile.firstName || 'My Profile'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-7">
        {authError && (
          <div role="alert" className="mb-5 p-4 rounded-2xl bg-[#FEF2F2]/95 border border-[#FECACA] text-xs text-[#B91C1C]">
            {authError}
          </div>
        )}

        {workspaceNotice && (
          <div className="mb-5 p-4 rounded-2xl glass-panel border border-[#BBF7D0] text-xs text-[#0C4F48] flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0 text-[#0F766E]" />
              {workspaceNotice}
            </span>
            <button
              type="button"
              onClick={() => setWorkspaceNotice(null)}
              aria-label="Dismiss notice"
              className="text-[#47605C] hover:text-[#102421] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'home' && (
          <OverviewView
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
            uid={currentUid}
            profile={profile}
            prescriptions={prescriptions}
            checkups={checkups}
            medicines={medicines}
            savedChats={savedChats}
            activeThreadId={activeChatThreadId}
            onSelectThread={setActiveChatThreadId}
            onSaveThread={handleSaveChatThread}
            onDeleteThread={handleDeleteChatThread}
          />
        )}
        {activeTab === 'scanner' && (
          <PrescriptionScannerView
            uid={currentUid}
            profile={profile}
            prescriptions={prescriptions}
            onSavePrescription={handleSavePrescription}
            onUpdateRefinement={handleUpdateRefinement}
            onDeletePrescription={handleDeletePrescription}
            onAddExtractedMedicines={handleAddExtractedMedicines}
          />
        )}
        {activeTab === 'trends' && (
          <CheckupTrendsView
            uid={currentUid}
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

      {/* Mobile Liquid Glass Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 liquid-glass-dock grid grid-cols-6 items-center px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl mx-0.5 text-[10px] font-semibold cursor-pointer transition-all ${
                active ? 'liquid-glass-tab-active' : 'text-[#47605C]'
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
