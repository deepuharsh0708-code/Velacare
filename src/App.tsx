import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Camera,
  FileSpreadsheet,
  Home,
  PhoneCall,
  Pill,
  UserCircle2,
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
  deleteCareContactFromFirestore,
  deleteCheckupFromFirestore,
  deleteMedicineFromFirestore,
  deletePrescriptionFromFirestore,
  fetchUserCareContacts,
  fetchUserCheckups,
  fetchUserMedicines,
  fetchUserPrescriptions,
  loadOrCreateUserProfile,
  saveCareContactToFirestore,
  saveCheckupToFirestore,
  saveMedicineToFirestore,
  savePrescriptionToFirestore,
  saveUserProfile,
  signInWithGoogle,
  signOutAccount,
  toggleMedicineTakenInFirestore,
  updatePrescriptionRefinementInFirestore,
} from './lib/firebase';
import {
  deletePasswordCareContact,
  deletePasswordCheckup,
  deletePasswordMedicine,
  deletePasswordPrescription,
  fetchPasswordSession,
  refinePasswordPrescription,
  savePasswordCareContact,
  savePasswordCheckup,
  savePasswordMedicine,
  savePasswordPrescription,
  savePasswordProfile,
  signInWithPasswordApi,
  signOutPasswordApi,
  signUpWithPasswordApi,
  togglePasswordMedicine,
  type ServerWorkspaceData,
} from './lib/passwordAuth';
import type {
  AppTab,
  CareContact,
  CheckupReport,
  ExtractedMedicineDraft,
  MedicineItem,
  PrescriptionRecord,
  TrendAnalysisResult,
  UserProfile,
} from './types/health';
import { getTodayIsoDate, isMedicineTakenForDate, makeSafeId } from './utils/healthLogic';

const DEMO_STORAGE_KEY = 'velacare_demo_workspace_v2';

interface DemoWorkspaceState {
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  contacts: CareContact[];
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
    trendAnalysis: DEMO_TREND_ANALYSIS,
  };
}

function loadDemoWorkspace(): DemoWorkspaceState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoWorkspaceState;
      if (parsed?.profile) {
        return parsed;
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

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'scanner', label: 'Rx Scanner', icon: Camera },
  { id: 'trends', label: 'Trends', icon: FileSpreadsheet },
  { id: 'medicines', label: 'Medicines', icon: Pill },
  { id: 'care', label: 'Care Team', icon: PhoneCall },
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

  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [dataLoading, setDataLoading] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(DEMO_PROFILE);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [checkups, setCheckups] = useState<CheckupReport[]>([]);
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [contacts, setContacts] = useState<CareContact[]>([]);
  const [trendAnalysis, setTrendAnalysis] = useState<TrendAnalysisResult | null>(null);

  const hasHadFirebaseUser = useRef(false);

  const applyServerWorkspace = useCallback((uid: string, email: string, workspace: ServerWorkspaceData) => {
    setServerUser({ uid, email });
    setIsDemoMode(false);
    setAuthError(null);
    setProfile(workspace.profile);
    setPrescriptions(workspace.prescriptions);
    setCheckups(workspace.checkups);
    setMedicines(workspace.medicines);
    setContacts(workspace.careContacts);
    setTrendAnalysis(null);
    setActiveTab('overview');
  }, []);

  const hydrateFirebaseUser = useCallback(async (user: User) => {
    setDataLoading(true);
    setAuthError(null);
    try {
      const prof = await loadOrCreateUserProfile(user);
      setProfile(prof);

      const [rxList, chkList, medList, careList] = await Promise.all([
        fetchUserPrescriptions(user.uid),
        fetchUserCheckups(user.uid),
        fetchUserMedicines(user.uid),
        fetchUserCareContacts(user.uid),
      ]);
      setPrescriptions(rxList);
      setCheckups(chkList);
      setMedicines(medList);
      setContacts(careList);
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
        setPrescriptions([]);
        setCheckups([]);
        setMedicines([]);
        setContacts([]);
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
      trendAnalysis: next.trendAnalysis !== undefined ? next.trendAnalysis : trendAnalysis,
    });
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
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
    const trimmedLogin = loginId.trim();

    const res =
      mode === 'signup'
        ? await signUpWithPasswordApi(trimmedLogin, password)
        : await signInWithPasswordApi(trimmedLogin, password);

    applyServerWorkspace(res.uid, res.email, res.workspace);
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
    setTrendAnalysis(demo.trendAnalysis);
    setIsDemoMode(true);
    setActiveTab('overview');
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
      setTrendAnalysis(null);
    }
    setIsDemoMode(false);
    setAuthError(null);
    setActiveTab('overview');
  };

  const currentUid = firebaseUser?.uid ?? serverUser?.uid ?? DEMO_UID;

  const handleCompleteOnboarding = async (completed: UserProfile) => {
    if (firebaseUser) {
      const saved = await saveUserProfile(
        firebaseUser.uid,
        { ...completed, profileCompleted: true },
        true,
      );
      setProfile(saved);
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
    setActiveTab('overview');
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
      const withDrafts = { ...saved, extractedMedicines: record.extractedMedicines };
      setPrescriptions((prev) => [withDrafts, ...prev]);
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

  const handleAddMedicine = async (item: MedicineItem) => {
    if (firebaseUser) {
      const saved = await saveMedicineToFirestore(firebaseUser.uid, item);
      setMedicines((prev) => [...prev, saved]);
    } else if (serverUser) {
      const saved = await savePasswordMedicine({ ...item, ownerId: serverUser.uid });
      setMedicines((prev) => [...prev, saved]);
    } else {
      const next = [...medicines, item];
      setMedicines(next);
      persistDemoIfActive({ medicines: next });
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

  const handleSetTrendAnalysis = (result: TrendAnalysisResult) => {
    setTrendAnalysis(result);
    persistDemoIfActive({ trendAnalysis: result });
  };

  if (!firebaseInitDone || !serverSessionInitDone) {
    return (
      <div className="min-h-screen bg-[#F4F7F6] flex items-center justify-center p-6">
        <p className="text-sm text-[#4E615D]">Loading your VelaCare workspace...</p>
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
      <div className="min-h-screen bg-[#F4F7F6] flex items-center justify-center p-6">
        <div className="bg-white border border-[#DCE5E2] rounded-2xl p-8 text-center text-sm text-[#4E615D]">
          Syncing your personal health records...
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
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col pb-20 md:pb-8">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#DCE5E2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="text-xl font-bold tracking-tight text-[#0F4C45] whitespace-nowrap shrink-0 font-display cursor-pointer"
          >
            VelaCare
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#0F4C45] border-[#0F766E]'
                      : 'text-[#4E615D] border-transparent hover:text-[#132320]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={() => setActiveTab('preferences')}
            aria-label="Open preferences and profile"
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'preferences'
                ? 'bg-[#0F4C45] text-white'
                : 'bg-[#F4F7F6] border border-[#CBD5E1] text-[#132320] hover:bg-[#E7EFEC]'
            }`}
          >
            <UserCircle2 className="w-4 h-4" />
            <span className="max-w-[110px] truncate">{profile.preferredName || profile.firstName || 'Preferences'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {authError && (
          <div role="alert" className="mb-6 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
            {authError}
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewView
            profile={profile}
            prescriptions={prescriptions}
            checkups={checkups}
            medicines={medicines}
            contacts={contacts}
            onNavigate={setActiveTab}
            onToggleMedicine={handleToggleMedicine}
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
            onAddMedicine={handleAddMedicine}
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
            onSaveProfile={handleSaveProfile}
            onSignOut={handleSignOut}
            onUpgradeToGoogleSignIn={handleGoogleSignIn}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Compact <= 15% height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-[#DCE5E2] grid grid-cols-5 items-center"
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
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#0F4C45]' : 'text-[#4E615D]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[68px]">{item.label}</span>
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
