import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { changePassword, login, me, register, logout, uploadAvatar } from '@/data/auth';
import { removeRegisteredPushToken } from '@/data/push';
import {
  ApiError,
  loadApiTokens,
  setApiTokens,
  forceTokenRefresh,
} from '@/lib/api-client';
import type { AuthUser, ProfileRole } from '@/types/models';

export type { ProfileRole } from '@/types/models';

export interface Profile {
  id: number;
  name: string;
  phone_number: string | null;
  role: ProfileRole;
  avatar_url: string | null;
}

export interface SignUpInput {
  name: string;
  phoneNumber: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: Profile | null;
  roles: string[];
  isAuthenticated: boolean;
  /** Boleh membuka layar `/admin`. */
  isAdmin: boolean;
  /** Boleh membuka layar `/seller`; admin ikut diizinkan. */
  canManageStore: boolean;
  /** True while the stored session is being restored. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  changeUserPassword: (oldPassword: string, newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshSession: () => Promise<void>;
  /** Mengunggah foto profil baru lalu menyegarkan identitas dari API. */
  updateAvatar: (uri: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function roleFromRoles(roles: string[]): ProfileRole {
  if (roles.includes('admin')) return 'admin';
  if (roles.includes('seller')) return 'seller';
  return 'customer';
}

function hasRole(user: AuthUser | null, role: string): boolean {
  return user?.roles.includes(role) ?? false;
}

/** Profil dibentuk dari respons `/auth/me`; backend pemilik datanya. */
function toProfile(user: AuthUser): Profile {
  return {
    id: user.id,
    name: user.name?.trim() || 'Pengguna Flowera',
    phone_number: user.phone_number ?? null,
    role: roleFromRoles(user.roles),
    avatar_url: user.avatar ?? null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  /**
   * Access token berumur pendek, jadi klaim role bisa basi. Refresh dulu lalu
   * baca `/auth/me` supaya token dan profil sama-sama terbaru.
   */
  const loadSession = useCallback(async (refreshFirst: boolean): Promise<AuthUser> => {
    const tokens = await loadApiTokens();
    if (!tokens) throw new ApiError('Sesi tidak ditemukan', 401);

    if (refreshFirst) await forceTokenRefresh();
    return me();
  }, []);

  const applyUser = useCallback((next: AuthUser) => {
    setUser(next);
  }, []);

  const refreshProfile = useCallback(async (): Promise<void> => {
    try {
      applyUser(await me());
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await setApiTokens(null);
        setUser(null);
      }
      throw error;
    }
  }, [applyUser]);

  const refreshSession = useCallback(async (): Promise<void> => {
    applyUser(await loadSession(true));
  }, [loadSession, applyUser]);

  useEffect(() => {
    let active = true;

    const bootstrap = async (): Promise<void> => {
      try {
        const next = await loadSession(false);
        if (active) setUser(next);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadSession]);

  /** Login/register mengembalikan token; identitas tetap diambil dari API. */
  const startSession = useCallback(
    async (response: { accessToken: string; refreshToken: string }): Promise<void> => {
      await setApiTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      try {
        applyUser(await me());
      } catch (error) {
        await setApiTokens(null);
        throw error;
      }
    },
    [applyUser]
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<void> => {
      await startSession(await login(email.trim().toLowerCase(), password));
    },
    [startSession]
  );

  const signUp = useCallback(
    async (input: SignUpInput): Promise<{ needsEmailConfirmation: boolean }> => {
      await startSession(
        await register({
          name: input.name.trim(),
          phone_number: input.phoneNumber,
          email: input.email.trim().toLowerCase(),
          password: input.password,
        })
      );
      return { needsEmailConfirmation: false };
    },
    [startSession]
  );

  const signOut = useCallback(async (): Promise<void> => {
    try {
      // Lepas token push selagi sesi masih valid, supaya notifikasi pesanan
      // akun ini tidak lagi masuk ke perangkat setelah logout.
      await removeRegisteredPushToken().catch(() => undefined);
      await logout();
    } catch {
      // A dead/expired session still has to be cleared locally.
    } finally {
      await setApiTokens(null);
      setUser(null);
    }
  }, []);

  const changeUserPassword = useCallback(
    async (oldPassword: string, newPassword: string): Promise<void> => {
      await changePassword(oldPassword, newPassword);
      // Backend mencabut refresh token lama, jadi sesi ini harus masuk ulang.
      await setApiTokens(null);
      setUser(null);
    },
    []
  );

  const updateUserAvatar = useCallback(
    async (uri: string): Promise<void> => {
      await uploadAvatar(uri);
      applyUser(await me());
    },
    [applyUser]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile: user ? toProfile(user) : null,
      roles: user?.roles ?? [],
      isAuthenticated: user !== null,
      isAdmin: hasRole(user, 'admin'),
      canManageStore: hasRole(user, 'seller') || hasRole(user, 'admin'),
      loading,
      signIn,
      signUp,
      signOut,
      changeUserPassword,
      refreshProfile,
      refreshSession,
      updateAvatar: updateUserAvatar,
    }),
    [
      user,
      loading,
      signIn,
      signUp,
      signOut,
      changeUserPassword,
      refreshProfile,
      refreshSession,
      updateUserAvatar,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export function roleLabel(role: ProfileRole): string {
  if (role === 'admin') return 'Admin';
  if (role === 'seller') return 'Penjual';
  return 'Pelanggan';
}
