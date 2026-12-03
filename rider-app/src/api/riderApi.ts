import { API_BASE_URL } from '../config';
import type { RiderAssignment, RiderEarningsProfile, RiderProfile, RiderSession } from '../types/rider';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
}

async function requestJson<T>(path: string, token?: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'message' in body
        ? String((body as { message: string }).message)
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return (body as ApiEnvelope<T>).data;
}

export function loginRider(identifier: string, password: string): Promise<RiderSession> {
  return requestJson<RiderSession>('/auth/login', undefined, {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export function updateAvailability(token: string, isOnline: boolean): Promise<RiderProfile> {
  return requestJson<RiderProfile>('/rider/availability', token, {
    method: 'PATCH',
    body: JSON.stringify({ isOnline }),
  });
}

export function updateLocation(token: string, latitude: number, longitude: number): Promise<RiderProfile> {
  return requestJson<RiderProfile>('/rider/location', token, {
    method: 'POST',
    body: JSON.stringify({ latitude, longitude }),
  });
}

export function getRiderProfile(token: string): Promise<RiderEarningsProfile> {
  return requestJson<RiderEarningsProfile>('/rider/profile', token);
}

export function getActiveAssignments(token: string): Promise<RiderAssignment[]> {
  return requestJson<RiderAssignment[]>('/rider/assignments/active', token);
}

export function acceptAssignment(token: string, assignmentId: number): Promise<RiderAssignment> {
  return requestJson<RiderAssignment>(`/rider/assignments/${assignmentId}/accept`, token, {
    method: 'POST',
  });
}

export function pickupOrder(token: string, assignmentId: number): Promise<RiderAssignment> {
  return requestJson<RiderAssignment>(`/rider/assignments/${assignmentId}/pickup`, token, {
    method: 'POST',
  });
}

export function markOutForDelivery(token: string, assignmentId: number): Promise<RiderAssignment> {
  return requestJson<RiderAssignment>(`/rider/assignments/${assignmentId}/out-for-delivery`, token, {
    method: 'POST',
  });
}

export function markDelivered(token: string, assignmentId: number, otp?: string): Promise<RiderAssignment> {
  return requestJson<RiderAssignment>(`/rider/assignments/${assignmentId}/deliver`, token, {
    method: 'POST',
    body: JSON.stringify({ otp: otp ?? null }),
  });
}

export function rejectAssignment(token: string, assignmentId: number): Promise<RiderAssignment> {
  return requestJson<RiderAssignment>(`/rider/assignments/${assignmentId}/reject`, token, {
    method: 'POST',
  });
}

export function markDeliveryFailed(token: string, assignmentId: number): Promise<RiderAssignment> {
  return requestJson<RiderAssignment>(`/rider/assignments/${assignmentId}/fail`, token, {
    method: 'POST',
  });
}
