"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { authErrorCode, authErrorMessage, safeNext, useAuth } from "@/lib/auth-context";
import heroStationImg from "@/public/images/hero-recycle-station.jpg";
import { FabricBackdrop } from "./fabric-backdrop";
import { Icon } from "./icons";
import { Logo } from "./logo";
import { Mascot } from "./mascot";
import { Button, ErrorState, Field, LoadingBlock, Tabs, cn } from "./ui";

type Mode = "masuk" | "daftar";

/** Penjelasan saat pengunjung dialihkan ke sini dari halaman yang butuh akun. */
const reasons: [prefix: string, text: string][] = [
  ["/dashboard", "Masuk dulu untuk membuka Dashboard."],
  ["/tukar", "Masuk dulu untuk menukar poin."],
  ["/hubung", "Masuk dulu supaya akunmu bisa tersambung ke stasiun."],
  ["/scan", "Masuk dulu untuk membuka Scan QR."],
  ["/riwayat", "Masuk dulu untuk melihat riwayatmu."],
  ["/profil", "Masuk dulu untuk membuka profilmu."],
  ["/admin", "Masuk dengan akun admin untuk membuka panel."],
];

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const {
    user,
    profile,
    isAdmin,
    loading,
    profileError,
    retryProfile,
    signIn,
    signInWithGoogle,
    signInWithGoogleRedirect,
    register,
    resetPassword,
    logOut,
  } = useAuth();
  const next = safeNext(params.get("next"));
  const reason = params.get("next") ? (reasons.find(([prefix]) => next.startsWith(prefix))?.[1] ?? null) : null;
  const passwordId = useId();
  const passwordErrorId = useId();

  const [mode, setMode] = useState<Mode>(params.get("mode") === "daftar" ? "daftar" : "masuk");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; password?: string }>({});

  // /dashboard adalah tujuan bawaan, jadi admin dibawa ke panelnya. Tautan tujuan lain tetap dihormati.
  const destination = isAdmin && next === "/dashboard" ? "/admin" : next;

  // Satu-satunya pengalihan setelah masuk: baru jalan setelah status admin diketahui.
  useEffect(() => {
    if (!loading && user && profile) router.replace(destination);
  }, [loading, user, profile, router, destination]);

  function switchMode(nextMode: Mode) {
    if (busy || googleBusy) return;
    setMode(nextMode);
    setResetMode(false);
    setResetSent(null);
    setError(null);
    setErrorCode("");
    setFieldErrors({});
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const errors: typeof fieldErrors = {};
    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (!resetMode && mode === "daftar") {
      if (cleanName.length < 2) errors.name = "Isi nama minimal 2 huruf.";
      else if (cleanName.length > 60) errors.name = "Nama maksimal 60 karakter.";
    }
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) errors.email = "Isi email yang valid, contoh: nama@kampus.ac.id";
    if (!resetMode && password.length < 6) errors.password = "Kata sandi minimal 6 karakter.";

    setFieldErrors(errors);
    setError(null);
    setErrorCode("");
    setResetSent(null);
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    try {
      if (resetMode) {
        await resetPassword(cleanEmail);
        setResetSent(`Jika ${cleanEmail} terdaftar, tautan reset kata sandi telah dikirim. Cek kotak masuk atau folder spam.`);
        setBusy(false);
        return;
      }
      if (mode === "daftar") await register(cleanName, cleanEmail, password);
      else await signIn(cleanEmail, password);
      // Cache Components menyimpan state form antar navigasi, jadi bersihkan sebelum dialihkan.
      setPassword("");
      setBusy(false);
    } catch (err) {
      setErrorCode(authErrorCode(err));
      setError(authErrorMessage(err));
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setErrorCode("");
    setFieldErrors({});
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
      setGoogleBusy(false);
    } catch (err) {
      setErrorCode(authErrorCode(err));
      setError(authErrorMessage(err));
      setGoogleBusy(false);
    }
  }

  async function handleGoogleRedirect() {
    setError(null);
    setErrorCode("");
    setGoogleBusy(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      setErrorCode(authErrorCode(err));
      setError(authErrorMessage(err));
      setGoogleBusy(false);
    }
  }

  const passwordNote = fieldErrors.password ?? (mode === "daftar" ? "Minimal 6 karakter." : undefined);

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="gingham relative hidden overflow-hidden border-r border-edge/30 lg:block">
        <FabricBackdrop variant="hero" />
        <div className="relative z-10 flex h-full flex-col justify-end gap-8 p-10">
          <div className="patch max-w-md overflow-hidden p-3">
            <Image
              src={heroStationImg}
              alt="Ilustrasi stasiun pengumpulan botol plastik daur ulang Twist & Tally"
              className="h-auto w-full rounded-[10px] object-cover"
            />
          </div>
          <div className="patch flex max-w-md items-center gap-5 p-6">
            <Mascot pose="calm" size={132} />
            <div>
              <p className="font-display text-3xl font-black leading-none">Satu akun untuk semua setoranmu.</p>
              <p className="mt-2 text-sm text-ink-soft">
                Scan QR di stasiun untuk menyambungkan akunmu. Poin dari botol yang kamu setor tersimpan di sini dan bisa ditukar jadi produk daur ulang.
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="mx-auto flex w-full max-w-md flex-col justify-center gap-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border-2 border-edge bg-card/70 px-3 text-sm font-bold text-ink transition hover:-translate-y-0.5 hover:border-ink hover:bg-paper-deep"
          >
            <Icon name="back" size={18} />
            Kembali
          </Link>
          <Logo />
        </div>

        {user && profileError ? (
          <div className="patch grid gap-4 p-5 sm:p-7">
            <ErrorState title="Profil akun belum siap" onRetry={retryProfile}>
              {profileError}
            </ErrorState>
            <Button variant="ghost" onClick={() => logOut()}>
              <Icon name="logout" size={18} />
              Keluar dari akun
            </Button>
          </div>
        ) : user && (loading || profile) ? (
          <div className="patch p-7">
            <LoadingBlock label="Membuka akunmu..." />
          </div>
        ) : (
          <div className="patch p-5 sm:p-7">
            {reason && (
              <div className="mb-4 rounded-[10px] border-2 border-fill bg-denim-soft px-3.5 py-2.5 text-sm font-bold">
                <p role="status">{reason}</p>
                {next.startsWith("/tukar") && (
                  <Link href="/katalog" className="inline-flex min-h-11 items-center underline underline-offset-4">
                    Lihat katalog tanpa masuk
                  </Link>
                )}
              </div>
            )}
            <Tabs
              label="Masuk atau buat akun"
              value={mode}
              onChange={switchMode}
              tabs={[
                { id: "masuk", label: "Masuk" },
                { id: "daftar", label: "Buat akun" },
              ]}
            />

            {!resetMode && (
              <div className="mt-5 grid gap-4">
                <Button
                  variant="ghost"
                  loading={googleBusy}
                  disabled={busy}
                  onClick={handleGoogle}
                  className="w-full border-ink/30 bg-card font-bold text-ink hover:border-ink"
                >
                  {!googleBusy && <GoogleMark />}
                  {mode === "daftar" ? "Daftar dengan Google" : "Masuk dengan Google"}
                </Button>

                <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-ink-soft">
                  <span className="h-px flex-1 bg-edge/35" aria-hidden="true" />
                  <span>atau pakai email</span>
                  <span className="h-px flex-1 bg-edge/35" aria-hidden="true" />
                </div>
              </div>
            )}

            <form
              onSubmit={submit}
              noValidate
              className="mt-4 grid gap-4"
              id={`panel-${mode}`}
              role="tabpanel"
              aria-labelledby={`tab-${mode}`}
            >
              {resetMode && (
                <div className="rounded-[12px] border border-edge/40 bg-paper-deep/65 px-3.5 py-2.5 text-sm text-ink-soft">
                  Masukkan email akunmu untuk menerima tautan pengaturan ulang kata sandi.
                </div>
              )}

              {!resetMode && mode === "daftar" && (
                <Field
                  label="Nama"
                  name="name"
                  autoComplete="name"
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={fieldErrors.name}
                  disabled={busy || googleBusy}
                />
              )}

              <Field
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                disabled={busy || googleBusy}
              />

              {!resetMode && (
                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={passwordId} className="text-sm font-bold">
                      Kata sandi
                    </label>
                    {mode === "masuk" && (
                      <button
                        type="button"
                        disabled={busy || googleBusy}
                        onClick={() => {
                          setResetMode(true);
                          setError(null);
                          setErrorCode("");
                          setFieldErrors({});
                          setResetSent(null);
                        }}
                        className="min-h-11 px-1 text-xs font-bold text-denim underline underline-offset-4 hover:text-ink disabled:opacity-50"
                      >
                        Lupa kata sandi?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id={passwordId}
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "daftar" ? "new-password" : "current-password"}
                      aria-invalid={fieldErrors.password ? true : undefined}
                      aria-describedby={passwordNote ? passwordErrorId : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={busy || googleBusy}
                      className={cn(
                        "min-h-12 w-full rounded-[10px] border-2 border-edge bg-card pl-3.5 pr-12 text-base text-ink",
                        "placeholder:text-ink-soft/80 disabled:opacity-60 aria-[invalid=true]:border-danger",
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      aria-pressed={showPassword}
                      className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-[8px] text-ink-soft transition hover:bg-paper-deep hover:text-ink"
                    >
                      <Icon name={showPassword ? "eyeOff" : "eye"} size={20} />
                    </button>
                  </div>
                  {passwordNote && (
                    <p
                      id={passwordErrorId}
                      className={cn("text-sm", fieldErrors.password ? "font-bold text-danger" : "text-ink-soft")}
                    >
                      {passwordNote}
                    </p>
                  )}
                </div>
              )}

              {resetSent && (
                <p role="status" className="rounded-[10px] border-2 border-fill bg-denim-soft px-3.5 py-2.5 text-sm font-bold text-ink">
                  {resetSent}
                </p>
              )}

              {error && (
                <div role="alert" className="grid gap-2 rounded-[10px] border-2 border-danger bg-danger-soft px-3.5 py-2.5 text-sm font-bold">
                  <p>{error}</p>
                  {errorCode === "auth/email-already-in-use" && mode === "daftar" && (
                    <button
                      type="button"
                      onClick={() => switchMode("masuk")}
                      className="w-fit text-left text-xs font-black text-ink underline underline-offset-4"
                    >
                      Pindah ke tab Masuk
                    </button>
                  )}
                  {errorCode === "auth/popup-blocked" && (
                    <button
                      type="button"
                      onClick={handleGoogleRedirect}
                      className="w-fit text-left text-xs font-black text-ink underline underline-offset-4"
                    >
                      Login Google layar penuh
                    </button>
                  )}
                </div>
              )}

              <Button type="submit" loading={busy} disabled={googleBusy} className="mt-1">
                {resetMode ? "Kirim tautan reset" : mode === "daftar" ? "Buat akun" : "Masuk"}
              </Button>

              {resetMode && (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setResetMode(false);
                    setError(null);
                    setErrorCode("");
                    setFieldErrors({});
                    setResetSent(null);
                  }}
                >
                  Kembali ke halaman Masuk
                </Button>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
