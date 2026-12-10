"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import { useDoc } from "./hooks";
import type { UserDoc, WithId } from "./types";

type AuthState = {
  user: User | null;
  profile: WithId<UserDoc> | null;
  isAdmin: boolean;
  /** true selama status login atau profil belum diketahui */
  loading: boolean;
  /** true sesaat saat proses keluar agar route guard tidak membelokkan ke /masuk */
  loggingOut: boolean;
  /** pesan galat jika profil pengguna gagal dimuat atau dibuat */
  profileError: string | null;
  retryProfile: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  /** Hanya untuk akun email; Firebase meminta kata sandi lama sebelum menggantinya. */
  changePassword: (current: string, next: string) => Promise<void>;
  logOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

let registrationInFlight = false;

export function safeNext(value: string | null): string {
  if (!value) return "/dashboard";
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/dashboard";
  }
  return trimmed;
}

async function createProfile(user: User, name: string) {
  const cleanName = name.trim().slice(0, 60) || "Pengguna";
  await setDoc(doc(db, "users", user.uid), {
    name: cleanName,
    email: user.email ?? "",
    points: 0,
    lifetimePoints: 0,
    totalBottles: 0,
    createdAt: serverTimestamp(),
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [authState, setAuthState] = useState<{ user: User | null; ready: boolean }>({ user: null, ready: false });
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileSyncError, setProfileSyncError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const attemptedCreateRef = useRef<string | null>(null);

  useEffect(() => {
    getRedirectResult(auth).catch(() => {});
    return onAuthStateChanged(auth, (user) => {
      attemptedCreateRef.current = null;
      setProfileSyncError(null);
      setAuthState({ user, ready: true });
    });
  }, []);

  const uid = authState.user?.uid ?? null;
  const profileDoc = useDoc<UserDoc>(uid ? `users/${uid}` : null);
  const adminDoc = useDoc<Record<string, never>>(uid ? `admins/${uid}` : null);

  const profileMissing = profileDoc.data === null && !profileDoc.error;

  useEffect(() => {
    const user = authState.user;
    if (!user || !profileMissing || registrationInFlight) return;
    const attemptKey = `${user.uid}:${retryNonce}`;
    if (attemptedCreateRef.current === attemptKey) return;
    attemptedCreateRef.current = attemptKey;

    const fallback = user.displayName || user.email?.split("@")[0] || "Pengguna";
    createProfile(user, fallback)
      .then(() => setProfileSyncError(null))
      .catch(() => {
        setProfileSyncError("Profil akun belum bisa disiapkan. Periksa koneksi internetmu, lalu coba lagi.");
      });
  }, [authState.user, profileMissing, retryNonce]);

  useEffect(() => {
    if (loggingOut && (pathname === "/" || pathname.startsWith("/masuk"))) {
      Promise.resolve().then(() => setLoggingOut(false));
    }
  }, [loggingOut, pathname]);

  const retryProfile = useCallback(() => {
    setProfileSyncError(null);
    setRetryNonce((n) => n + 1);
  }, []);

  const value = useMemo<AuthState>(() => {
    const user = authState.user;
    const profileError =
      user !== null
        ? profileSyncError ??
          (profileDoc.error ? "Gagal membaca data akun dari server. Periksa koneksi internetmu, lalu coba lagi." : null)
        : null;
    const waitingProfileCreate = profileMissing && profileError === null;
    const loading =
      !authState.ready || (user !== null && (profileDoc.loading || adminDoc.loading || waitingProfileCreate));

    return {
      user,
      profile: profileDoc.data ?? null,
      isAdmin: Boolean(adminDoc.data),
      loading,
      loggingOut,
      profileError,
      retryProfile,
      signIn: async (email, password) => {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      },
      signInWithGoogle: async () => {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await signInWithPopup(auth, provider);
      },
      signInWithGoogleRedirect: async () => {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await signInWithRedirect(auth, provider);
      },
      register: async (name, email, password) => {
        const cleanName = name.trim().slice(0, 60);
        const cleanEmail = email.trim();
        registrationInFlight = true;
        try {
          const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
          await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
          await createProfile(cred.user, cleanName);
          setProfileSyncError(null);
        } finally {
          registrationInFlight = false;
        }
      },
      resetPassword: async (email) => {
        await sendPasswordResetEmail(auth, email.trim());
      },
      changePassword: async (current, next) => {
        const account = auth.currentUser;
        if (!account?.email) throw new Error("Tidak ada akun email yang sedang masuk.");
        await reauthenticateWithCredential(account, EmailAuthProvider.credential(account.email, current));
        await updatePassword(account, next);
      },
      logOut: async () => {
        setLoggingOut(true);
        try {
          await signOut(auth);
        } catch (err) {
          setLoggingOut(false);
          throw err;
        }
      },
    };
  }, [authState, profileDoc.data, profileDoc.loading, profileDoc.error, adminDoc.data, adminDoc.loading, profileMissing, profileSyncError, retryProfile, loggingOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}

export function authErrorCode(error: unknown): string {
  return typeof error === "object" && error && "code" in error ? String((error as { code: string }).code) : "";
}

export function authErrorMessage(error: unknown): string {
  const code = authErrorCode(error);
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau kata sandi tidak cocok. Periksa lagi, lalu coba masuk.";
    case "auth/email-already-in-use":
      return "Email ini sudah terdaftar. Pakai tab Masuk untuk membuka akunnya.";
    case "auth/weak-password":
      return "Kata sandi terlalu pendek. Pakai minimal 6 karakter.";
    case "auth/missing-password":
      return "Masukkan kata sandi terlebih dahulu.";
    case "auth/invalid-email":
      return "Format email belum benar. Contoh: nama@kampus.ac.id";
    case "auth/user-disabled":
      return "Akun ini sedang dinonaktifkan. Hubungi admin untuk bantuan.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.";
    case "auth/network-request-failed":
      return "Koneksi internet terputus. Cek jaringan, lalu coba lagi.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Login Google dibatalkan. Silakan coba lagi.";
    case "auth/popup-blocked":
      return "Jendela login Google diblokir browser. Izinkan pop-up atau gunakan tombol login Google layar penuh di bawah.";
    case "auth/operation-not-supported-in-this-environment":
      return "Browser ini tidak mendukung pop-up login Google. Coba gunakan login email dan kata sandi.";
    case "auth/unauthorized-domain":
      return "Domain situs ini belum diizinkan di Firebase Authentication.";
    case "auth/account-exists-with-different-credential":
      return "Email ini sudah terdaftar dengan metode masuk lain. Gunakan email dan kata sandi.";
    case "auth/operation-not-allowed":
      return "Login Google belum diaktifkan di Firebase Authentication project ini.";
    default:
      return "Gagal memproses akun. Coba lagi sebentar lagi.";
  }
}
