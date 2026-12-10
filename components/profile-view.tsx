"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, type FormEvent } from "react";
import { renameUser } from "@/lib/actions";
import { authErrorCode, authErrorMessage, useAuth } from "@/lib/auth-context";
import { formatNumber } from "@/lib/format";
import { Icon } from "./icons";
import { toast, useTheme } from "./providers";
import { Button, Field, LinkButton, PageTitle, Sheet, Switch } from "./ui";

export function ProfileView({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const { profile, user, isAdmin, logOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(profile?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  // Halaman ini disimpan saat pindah rute; isian kata sandi tidak boleh ikut tersimpan.
  useLayoutEffect(() => () => setChangingPassword(false), []);

  if (!profile || !user) return null;
  const hasPassword = user.providerData.some((p) => p.providerId === "password");

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    const clean = name.trim();
    if (clean.length < 2) {
      setError("Isi nama minimal 2 huruf.");
      return;
    }
    if (clean.length > 60) {
      setError("Nama maksimal 60 karakter.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await renameUser(user.uid, clean);
      toast.ok("Nama diperbarui.");
    } catch {
      toast.error("Nama belum tersimpan. Coba lagi sebentar lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    await logOut();
    router.replace("/");
  }

  return (
    <div className={embedded ? "grid max-w-2xl gap-6" : "mx-auto grid max-w-xl gap-6"}>
      <PageTitle as={embedded ? "h2" : "h1"} title="Profil" className="mb-0" />

      <dl className="grid grid-cols-2 gap-3">
        <div className="patch patch-denim px-5 py-4">
          <dt className="text-sm text-on-fill/85">Botol disetor</dt>
          <dd className="font-display text-5xl font-black leading-none">{formatNumber(profile.totalBottles)}</dd>
        </div>
        <div className="patch patch-linen px-5 py-4">
          <dt className="text-sm text-ink-soft">Poin sepanjang masa</dt>
          <dd className="font-display text-5xl font-black leading-none">{formatNumber(profile.lifetimePoints)}</dd>
        </div>
      </dl>

      <form onSubmit={save} noValidate className="patch grid gap-4 p-5">
        <Field label="Nama" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} error={error} autoComplete="name" />
        <Field label="Email" value={profile.email} readOnly hint="Email dipakai untuk masuk dan tidak bisa diubah di sini." />
        <Button type="submit" loading={busy} disabled={name.trim() === profile.name}>
          Simpan nama
        </Button>
      </form>

      <section aria-labelledby="sandi" className="patch flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="min-w-[12rem] flex-1">
          <h2 id="sandi" className="font-sans text-base font-bold">
            Kata sandi
          </h2>
          <p className="text-sm text-ink-soft">
            {hasPassword ? "Dipakai untuk masuk dengan email." : "Akun ini masuk lewat Google, jadi kata sandinya diatur di akun Google."}
          </p>
        </div>
        {hasPassword && (
          <Button variant="ghost" size="sm" onClick={() => setChangingPassword(true)}>
            Ubah kata sandi
          </Button>
        )}
      </section>

      <Sheet open={changingPassword} onClose={() => setChangingPassword(false)} title="Ubah kata sandi">
        <PasswordForm onDone={() => setChangingPassword(false)} />
      </Sheet>

      <div className="patch p-5">
        <Switch checked={theme === "dark"} onChange={(on) => setTheme(on ? "dark" : "light")} label="Tampilan gelap" />
      </div>

      <div className="grid gap-3">
        {isAdmin && (
          <LinkButton href="/admin" variant="ghost">
            <Icon name="sliders" size={20} />
            Buka panel admin
          </LinkButton>
        )}
        <Button variant="ghost" onClick={leave}>
          <Icon name="logout" size={20} />
          Keluar dari akun
        </Button>
      </div>
    </div>
  );
}

/** Dipasang di dalam Sheet, jadi isiannya hilang begitu lembar ditutup. */
function PasswordForm({ onDone }: { onDone: () => void }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ current?: string; next?: string; repeat?: string; form?: string }>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!current) found.current = "Isi kata sandi yang sekarang.";
    if (next.length < 6) found.next = "Pakai minimal 6 karakter.";
    else if (next === current) found.next = "Harus berbeda dari kata sandi sekarang.";
    if (repeat !== next) found.repeat = "Belum sama dengan kata sandi baru.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      await changePassword(current, next);
      toast.ok("Kata sandi diperbarui.");
      onDone();
    } catch (error) {
      const code = authErrorCode(error);
      if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
        setErrors({ current: "Kata sandi sekarang salah." });
      } else if (code === "auth/weak-password" || code === "auth/password-does-not-meet-requirements") {
        setErrors({ next: "Kata sandi baru terlalu lemah. Coba yang lebih panjang." });
      } else {
        // Ditulis di dalam lembar: toast tertutup oleh dialog modal.
        setErrors({ form: authErrorMessage(error) });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Field label="Kata sandi sekarang" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current} />
      <Field label="Kata sandi baru" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} />
      <Field label="Ulangi kata sandi baru" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} error={errors.repeat} />
      {errors.form && (
        <p role="alert" className="text-sm font-bold text-danger">
          {errors.form}
        </p>
      )}
      <Button type="submit" loading={busy}>
        Simpan kata sandi
      </Button>
    </form>
  );
}
