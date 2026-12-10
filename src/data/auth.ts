import { apiRequest, appendFile, fileFromUri } from '@/lib/api-client';
import type { AuthResponse, AuthUser, ProfileDetail } from '@/types/models';

export function login(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    auth: false,
    body: { email, password },
  });
}

export function register(input: {
  name: string;
  phone_number: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    auth: false,
    body: input,
  });
}

export function logout(): Promise<unknown> {
  return apiRequest('/auth/logout', { method: 'POST' });
}

export function me(): Promise<AuthUser> {
  return apiRequest<AuthUser>('/auth/me');
}

export function changePassword(oldPassword: string, newPassword: string): Promise<unknown> {
  return apiRequest('/auth/change-password', {
    method: 'POST',
    body: { oldPassword, newPassword },
  });
}

export function getProfileDetail(): Promise<{ status: string; data: ProfileDetail }> {
  return apiRequest('/user/profile/detail');
}

export function updateProfile(input: {
  birth_place?: string;
  birth_date?: string;
  gender?: string;
  no_hp?: string;
}): Promise<unknown> {
  return apiRequest('/user/profile/update', { method: 'PUT', body: input });
}

/** Mengunggah foto profil; backend menyimpan path baru dan menghapus yang lama. */
export async function uploadAvatar(uri: string): Promise<string> {
  const form = new FormData();
  await appendFile(form, 'file', fileFromUri(uri, 'avatar.jpg'));

  const response = await apiRequest<{ status: string; message: string; avatar: string }>(
    '/user/profile/avatar',
    { method: 'POST', formData: form }
  );

  return response.avatar;
}
