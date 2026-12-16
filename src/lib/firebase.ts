import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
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
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CareContact,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';
import {
  validateCareContactPayload,
  validateCheckupPayload,
  validateMedicinePayload,
  validatePrescriptionPayload,
  validateUserProfilePayload,
} from '../utils/validation';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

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
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreateUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        uid: user.uid,
        preferredName: data.preferredName || user.displayName || 'Friend',
        email: data.email || user.email || '',
        age: data.age || '',
        bloodGroup: data.bloodGroup || '',
        allergies: data.allergies || '',
        conditions: data.conditions || '',
        sosNote: data.sosNote || '',
      };
    }

    const defaultName = (user.displayName || user.email?.split('@')[0] || 'Friend').slice(0, 80);
    const validated = validateUserProfilePayload({
      uid: user.uid,
      preferredName: defaultName,
      email: user.email || '',
      age: '',
      bloodGroup: '',
      allergies: '',
      conditions: '',
      sosNote: 'Please check on me and bring my medicine list.',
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

export async function saveUserProfile(profile: UserProfile): Promise<UserProfile> {
  const validated = validateUserProfilePayload(profile);
  if (!validated.ok) throw new Error(validated.error);
  const path = `users/${validated.data.uid}`;
  try {
    await setDoc(doc(db, 'users', validated.data.uid), {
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
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as PrescriptionRecord),
        createdAt: undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePrescriptionToFirestore(uid: string, record: PrescriptionRecord): Promise<PrescriptionRecord> {
  const validated = validatePrescriptionPayload({ ...record, ownerId: uid });
  if (!validated.ok) throw new Error(validated.error);
  const path = `users/${uid}/prescriptions/${validated.data.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/prescriptions`, validated.data.id), {
      ...validated.data,
      createdAt: serverTimestamp(),
    });
    return validated.data;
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
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as CheckupReport),
      createdAt: undefined,
    }));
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
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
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
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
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
