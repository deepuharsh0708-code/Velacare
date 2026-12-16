import type {
  CareContact,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';

export interface ServerWorkspaceData {
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  careContacts: CareContact[];
}

export interface ServerAuthResponse {
  uid: string;
  email: string;
  workspace: ServerWorkspaceData;
}

export interface ServerSessionResponse {
  authenticated: boolean;
  uid?: string;
  email?: string;
  workspace?: ServerWorkspaceData;
}

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const errMsg =
      typeof payload.error === 'string' && payload.error.trim()
        ? payload.error
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export async function fetchPasswordSession(): Promise<ServerSessionResponse> {
  return apiRequest<ServerSessionResponse>('/api/auth/session', { method: 'GET' });
}

export async function signUpWithPasswordApi(
  loginId: string,
  password: string,
): Promise<ServerAuthResponse> {
  return apiRequest<ServerAuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ loginId, password }),
  });
}

export async function signInWithPasswordApi(
  loginId: string,
  password: string,
): Promise<ServerAuthResponse> {
  return apiRequest<ServerAuthResponse>('/api/auth/signin', {
    method: 'POST',
    body: JSON.stringify({ loginId, password }),
  });
}

export async function signOutPasswordApi(): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/auth/signout', { method: 'POST' });
}

export async function savePasswordProfile(
  profile: UserProfile,
  requireOnboardingFields = false,
): Promise<UserProfile> {
  return apiRequest<UserProfile>('/api/workspace/profile', {
    method: 'PUT',
    body: JSON.stringify({ profile, requireOnboardingFields }),
  });
}

export async function savePasswordPrescription(
  record: PrescriptionRecord,
): Promise<PrescriptionRecord> {
  return apiRequest<PrescriptionRecord>('/api/workspace/prescriptions', {
    method: 'POST',
    body: JSON.stringify(record),
  });
}

export async function refinePasswordPrescription(
  id: string,
  answeredSymptoms: string,
  refinedAdvice: string,
): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/workspace/prescriptions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ answeredSymptoms, refinedAdvice }),
  });
}

export async function deletePasswordPrescription(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/workspace/prescriptions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function savePasswordCheckup(report: CheckupReport): Promise<CheckupReport> {
  return apiRequest<CheckupReport>('/api/workspace/checkups', {
    method: 'POST',
    body: JSON.stringify(report),
  });
}

export async function deletePasswordCheckup(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/workspace/checkups/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function savePasswordMedicine(item: MedicineItem): Promise<MedicineItem> {
  return apiRequest<MedicineItem>('/api/workspace/medicines', {
    method: 'POST',
    body: JSON.stringify(item),
  });
}

export async function togglePasswordMedicine(
  id: string,
  takenToday: boolean,
  lastTakenDate: string,
): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/workspace/medicines/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ takenToday, lastTakenDate }),
  });
}

export async function deletePasswordMedicine(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/workspace/medicines/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function savePasswordCareContact(contact: CareContact): Promise<CareContact> {
  return apiRequest<CareContact>('/api/workspace/careContacts', {
    method: 'POST',
    body: JSON.stringify(contact),
  });
}

export async function deletePasswordCareContact(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/workspace/careContacts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
