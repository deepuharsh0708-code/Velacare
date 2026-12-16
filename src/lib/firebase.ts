import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CareContact,
  ChatThread,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';
import {
  validateCareContactPayload,
  validateChatThreadPayload,
  validateCheckupPayload,
  validateMedicinePayload,
  validatePrescriptionPayload,
  validateUserProfilePayload,
} from '../utils/validation';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/calendar.events');

let inMemoryCalendarAccessToken: string | null = null;

export function getCalendarAccessToken(): string | null {
  return inMemoryCalendarAccessToken;
}

export function clearCalendarAccessToken(): void {
  inMemoryCalendarAccessToken = null;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    inMemoryCalendarAccessToken = credential.accessToken;
  }
  return result.user;
}

export async function connectGoogleCalendar(): Promise<string> {
  const calendarProvider = new GoogleAuthProvider();
  calendarProvider.addScope('https://www.googleapis.com/auth/calendar.events');
  if (auth.currentUser?.email) {
    calendarProvider.setCustomParameters({ login_hint: auth.currentUser.email });
  }
  const result = await signInWithPopup(auth, calendarProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google Calendar permission was not granted. Please allow Calendar access in the popup.');
  }
  inMemoryCalendarAccessToken = credential.accessToken;
  return credential.accessToken;
}

export async function signUpWithEmailPassword(email: string, password: string): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signInWithEmailPassword(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  inMemoryCalendarAccessToken = null;
  await signOut(auth);
}

export async function loadOrCreateUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfile>;
      const fallbackFirst = (
        data.firstName ||
        data.preferredName ||
        user.displayName?.split(' ')[0] ||
        user.email?.split('@')[0] ||
        'Friend'
      ).slice(0, 60);

      const hydrated: UserProfile = {
        uid: user.uid,
        firstName: fallbackFirst,
        surname: data.surname || user.displayName?.split(' ').slice(1).join(' ') || '',
        preferredName: data.preferredName || fallbackFirst,
        email: data.email || user.email || '',
        age: data.age || '',
        dob: data.dob || '',
        weight: data.weight || '',
        height: data.height || '',
        bloodGroup: data.bloodGroup || '',
        symptoms: data.symptoms || '',
        allergies: data.allergies || '',
        conditions: data.conditions || '',
        sosNote: data.sosNote || '',
        profileCompleted: Boolean(
          data.profileCompleted && fallbackFirst && data.age && data.dob && data.bloodGroup,
        ),
      };

      if (data.firstName === undefined || data.profileCompleted === undefined) {
        const validated = validateUserProfilePayload(hydrated);
        if (validated.ok) {
          await setDoc(doc(db, 'users', user.uid), {
            ...validated.data,
            updatedAt: serverTimestamp(),
          });
          return validated.data;
        }
      }
      return hydrated;
    }

    const parts = (user.displayName || '').trim().split(/\s+/);
    const defaultFirst = (parts[0] || user.email?.split('@')[0] || 'Friend').slice(0, 60);
    const defaultSurname = parts.slice(1).join(' ').slice(0, 60);

    const validated = validateUserProfilePayload({
      uid: user.uid,
      firstName: defaultFirst,
      surname: defaultSurname,
      preferredName: defaultFirst,
      email: user.email || user.phoneNumber || '',
      age: '',
      dob: '',
      weight: '',
      height: '',
      bloodGroup: '',
      symptoms: '',
      allergies: '',
      conditions: '',
      sosNote: 'Please check on me and bring my medicine list.',
      profileCompleted: false,
    });
    if (!validated.ok) throw new Error(validated.error);

    await setDoc(doc(db, 'users', user.uid), {
      ...validated.data,
      updatedAt: serverTimestamp(),
    });
    return validated.data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: UserProfile,
  requireOnboardingFields = false,
): Promise<UserProfile> {
  const validated = validateUserProfilePayload({
    ...profile,
    uid,
    requireOnboardingFields,
  });
  if (!validated.ok) throw new Error(validated.error);
  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      ...validated.data,
      updatedAt: serverTimestamp(),
    });
    return validated.data;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserPrescriptions(uid: string): Promise<PrescriptionRecord[]> {
  const path = `users/${uid}/prescriptions`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        ...(d.data() as PrescriptionRecord),
        createdAt: undefined,
      }))
      .sort((a, b) => b.recordedDate.localeCompare(a.recordedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePrescriptionToFirestore(uid: string, record: PrescriptionRecord): Promise<PrescriptionRecord> {
  const validated = validatePrescriptionPayload({ ...record, ownerId: uid });
  if (!validated.ok) throw new Error(validated.error);
  const path = `users/${uid}/prescriptions/${validated.data.id}`;
  const fullRecord: PrescriptionRecord = {
    ...validated.data,
    ...(Array.isArray(record.extractedMedicines) && record.extractedMedicines.length > 0
      ? { extractedMedicines: record.extractedMedicines }
      : {}),
    ...(record.hindiTranslation ? { hindiTranslation: record.hindiTranslation } : {}),
  };
  try {
    await setDoc(doc(db, `users/${uid}/prescriptions`, validated.data.id), {
      ...fullRecord,
      createdAt: serverTimestamp(),
    });
    return fullRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePrescriptionRefinementInFirestore(
  uid: string,
  prescriptionId: string,
  answeredSymptoms: string,
  refinedAdvice: string,
): Promise<void> {
  const path = `users/${uid}/prescriptions/${prescriptionId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/prescriptions`, prescriptionId), {
      answeredSymptoms: answeredSymptoms.slice(0, 1000),
      refinedAdvice: refinedAdvice.slice(0, 1200),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePrescriptionFromFirestore(uid: string, prescriptionId: string): Promise<void> {
  const path = `users/${uid}/prescriptions/${prescriptionId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/prescriptions`, prescriptionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserCheckups(uid: string): Promise<CheckupReport[]> {
  const path = `users/${uid}/checkups`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        ...(d.data() as CheckupReport),
        createdAt: undefined,
      }))
      .sort((a, b) => a.reportDate.localeCompare(b.reportDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCheckupToFirestore(uid: string, report: CheckupReport): Promise<CheckupReport> {
  const validated = validateCheckupPayload({ ...report, ownerId: uid });
  if (!validated.ok) throw new Error(validated.error);
  const path = `users/${uid}/checkups/${validated.data.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/checkups`, validated.data.id), {
      ...validated.data,
      createdAt: serverTimestamp(),
    });
    return validated.data;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCheckupFromFirestore(uid: string, checkupId: string): Promise<void> {
  const path = `users/${uid}/checkups/${checkupId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/checkups`, checkupId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserMedicines(uid: string): Promise<MedicineItem[]> {
  const path = `users/${uid}/medicines`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as MedicineItem),
      createdAt: undefined,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMedicineToFirestore(uid: string, item: MedicineItem): Promise<MedicineItem> {
  const validated = validateMedicinePayload({ ...item, ownerId: uid });
  if (!validated.ok) throw new Error(validated.error);
  const path = `users/${uid}/medicines/${validated.data.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/medicines`, validated.data.id), {
      ...validated.data,
      createdAt: serverTimestamp(),
    });
    return validated.data;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleMedicineTakenInFirestore(
  uid: string,
  medicineId: string,
  takenToday: boolean,
  lastTakenDate: string,
): Promise<void> {
  const path = `users/${uid}/medicines/${medicineId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/medicines`, medicineId), {
      takenToday,
      lastTakenDate: lastTakenDate.slice(0, 32),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMedicineCalendarEventInFirestore(
  uid: string,
  medicineId: string,
  calendarEventId: string,
): Promise<void> {
  const path = `users/${uid}/medicines/${medicineId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/medicines`, medicineId), {
      calendarEventId: calendarEventId.slice(0, 160),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMedicineFromFirestore(uid: string, medicineId: string): Promise<void> {
  const path = `users/${uid}/medicines/${medicineId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/medicines`, medicineId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserCareContacts(uid: string): Promise<CareContact[]> {
  const path = `users/${uid}/careContacts`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as CareContact),
      createdAt: undefined,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCareContactToFirestore(uid: string, contact: CareContact): Promise<CareContact> {
  const validated = validateCareContactPayload({ ...contact, ownerId: uid });
  if (!validated.ok) throw new Error(validated.error);
  const path = `users/${uid}/careContacts/${validated.data.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/careContacts`, validated.data.id), {
      ...validated.data,
      createdAt: serverTimestamp(),
    });
    return validated.data;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCareContactFromFirestore(uid: string, contactId: string): Promise<void> {
  const path = `users/${uid}/careContacts/${contactId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/careContacts`, contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserChats(uid: string): Promise<ChatThread[]> {
  const path = `users/${uid}/chats`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        ...(d.data() as ChatThread),
        createdAt: undefined,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChatThreadToFirestore(
  uid: string,
  thread: ChatThread,
  isExisting = false,
): Promise<ChatThread> {
  const validated = validateChatThreadPayload({ ...thread, ownerId: uid });
  if (!validated.ok) throw new Error(validated.error);
  const path = `users/${uid}/chats/${validated.data.id}`;
  const docRef = doc(db, `users/${uid}/chats`, validated.data.id);

  if (isExisting) {
    try {
      await updateDoc(docRef, {
        title: validated.data.title,
        updatedAt: validated.data.updatedAt,
        messages: validated.data.messages,
      });
      return validated.data;
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
      if (!code.includes('not-found')) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  }

  try {
    await setDoc(docRef, {
      ...validated.data,
      createdAt: serverTimestamp(),
    });
    return validated.data;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteChatThreadFromFirestore(uid: string, chatId: string): Promise<void> {
  const path = `users/${uid}/chats/${chatId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/chats`, chatId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
