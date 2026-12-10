"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ActionError,
  claimDeposit,
  connectToBin,
  disconnectFromBin,
  expireDeposit,
  liveSession,
} from "@/lib/actions";
import { useAuth } from "@/lib/auth-context";
import { useCelebration } from "@/lib/celebrate";
import { extractSampahId, extractTicketId, fillPercent, stationName } from "@/lib/format";
import { useDoc, useNow } from "@/lib/hooks";
import { MIN_BOTTLE_CM, sortTiers, sumPoints, withDefaults } from "@/lib/points";
import type { Bin, Deposit, PointsSettings } from "@/lib/types";
import { BinArt } from "./bin-art";
import { Burst } from "./burst";
import { ClaimCard, totalMs, useMyDeposits } from "./claims";
import { Countdown } from "./countdown";
import { toast } from "./providers";
import { Button, Chip, ErrorState, FillGauge, LinkButton, LoadingBlock, PageTitle, Points } from "./ui";

const LIVE_SENSOR_TTL_MS = 15_000;

/** Judul kartu penutup, sesuai nasib botol di sesi yang baru berakhir. */
const endings = {
  claimed: { title: "Poin Diklaim & Hubungan Diputus", note: null },
  pending: { title: "Hubungan Diputus, Poin Belum Diklaim", note: "Tekan tombol klaim di atas sebelum hitung mundur habis." },
  expired: { title: "Hubungan Diputus, Poin Hangus", note: "Batas waktu klaim setoran tadi sudah habis." },
  unsent: { title: "Hubungan Diputus, Botol Belum Dikirim", note: "Poin belum masuk karena botolnya belum dikirim dari layar stasiun." },
  empty: { title: "Hubungan Diputus (Belum Ada Botol)", note: "Tidak ada poin yang diklaim." },
};

export function ConnectView() {
  const searchParams = useSearchParams();
  const ticketId = extractTicketId(searchParams.get("tiket") ?? "");
  const sampahId = extractSampahId(searchParams.get("sampah") ?? "");
  const scanNonce = searchParams.get("scan");

  // Next menyimpan state halaman ini saat pindah rute. Tiap scan baru harus mulai dari nol, tetapi
  // kuncinya tidak boleh berubah saat ?scan= dibuang dari alamat setelah tersambung.
  const [scanKey, setScanKey] = useState(scanNonce);
  if (scanNonce && scanNonce !== scanKey) setScanKey(scanNonce);

  if (ticketId) return <TicketClaimView key={ticketId} ticketId={ticketId} />;
  return <BinConnectView key={`${sampahId}:${scanKey}`} sampahId={sampahId} scanNonce={scanNonce} />;
}

/** Alur: scan QR dari /scan -> terhubung sekali -> setor multi-botol -> klaim & putus -> wajib scan ulang jika mau lagi. */
function BinConnectView({ sampahId, scanNonce }: { sampahId: string | null; scanNonce: string | null }) {
  const { profile, user } = useAuth();
  const bin = useDoc<Bin>(sampahId ? `bins/${sampahId}` : null);
  const settingsDoc = useDoc<PointsSettings>("settings/points");
  const deposits = useMyDeposits(user?.uid ?? null);
  const now = useNow(500);

  const [busy, setBusy] = useState(false);
  const [connectedOnce, setConnectedOnce] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [needsFreshScan, setNeedsFreshScan] = useState(false);
  const [claimedHere, setClaimedHere] = useState(false);
  const [sessionStart, setSessionStart] = useState<number | null>(null);
  const [unsentCount, setUnsentCount] = useState(0);
  const autoTriedRef = useRef<string | null>(null);

  const data = bin.data;
  const settings = withDefaults(settingsDoc.data);
  const tiers = sortTiers(settings.tiers);
  const session = data ? liveSession(data, now) : null;
  const mine = Boolean(session && session.userId === user?.uid);
  const taken = Boolean(session && session.userId !== user?.uid);

  // Diingat selama tersambung, karena data sesi sudah kosong saat kartu penutup ditampilkan.
  if (session && mine) {
    const startedAt = session.startedAt?.toMillis() ?? null;
    if (startedAt !== null && startedAt !== sessionStart) setSessionStart(startedAt);
    const inBasket = session.basket?.length ?? 0;
    if (inBasket !== unsentCount) setUnsentCount(inBasket);
  }

  // Hubungkan HANYA bila datang dari hasil scan kamera baru (bukan refresh / klik hubungkan ulang).
  useEffect(() => {
    if (!sampahId || !data || !profile || !user) return;
    if (sessionEnded || connectedOnce || mine || taken || session !== null) return;
    if (autoTriedRef.current === sampahId) return;
    autoTriedRef.current = sampahId;

    let storedNonce: string | null = null;
    try {
      storedNonce = sessionStorage.getItem(`scan-qr:${sampahId}`);
      if (storedNonce) sessionStorage.removeItem(`scan-qr:${sampahId}`);
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }

    const validFreshScan = Boolean(scanNonce && (!storedNonce || storedNonce === scanNonce));
    if (!validFreshScan) {
      Promise.resolve().then(() => setNeedsFreshScan(true));
      return;
    }

    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/hubung?sampah=${sampahId}`);
    }

    connectToBin(data.sampahId, profile, settings.sessionExpiryMinutes)
      .then(() => {
        setConnectedOnce(true);
        toast.ok(`Akun ${profile.name} terhubung ke ${stationName(data.name)}.`);
      })
      .catch((error) => {
        setNeedsFreshScan(true);
        toast.error(error instanceof ActionError ? error.message : "Gagal menghubungkan akun.");
      });
  }, [
    sampahId,
    scanNonce,
    data,
    profile,
    user,
    sessionEnded,
    connectedOnce,
    mine,
    taken,
    session,
    settings.sessionExpiryMinutes,
  ]);

  if (!sampahId) {
    return (
      <div className="mx-auto grid max-w-md gap-4">
        <ErrorState title="QR tidak dikenali">
          Arahkan kamera ke QR yang tampil di layar Deteksi Botol Twist &amp; Tally.
        </ErrorState>
        <LinkButton href="/scan" variant="thread">
          Kembali ke Scan QR
        </LinkButton>
      </div>
    );
  }
  if (bin.loading || settingsDoc.loading) return <LoadingBlock label={`Memeriksa sambungan ke ${sampahId}...`} />;
  if (bin.error) {
    return (
      <ErrorState title="Stasiun belum bisa dibuka">
        Periksa koneksi internetmu, lalu scan ulang QR-nya.
      </ErrorState>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto grid max-w-md gap-4">
        <ErrorState title="Stasiun tidak ditemukan">
          Tidak ada tempat sampah dengan ID {sampahId}.
        </ErrorState>
        <LinkButton href="/scan" variant="thread">
          Scan ulang
        </LinkButton>
      </div>
    );
  }

  const percent = fillPercent(data.bottleCount, data.capacityBottles);
  const basket = session?.basket ?? [];
  const basketPoints = sumPoints(basket);

  const liveSensorFresh =
    data.liveSensor && data.liveSensor.updatedAt && now - data.liveSensor.updatedAt.toMillis() <= LIVE_SENSOR_TTL_MS
      ? data.liveSensor
      : null;

  const myPending = (deposits.data ?? [])
    .filter((d) => d.binId === data.sampahId && d.status === "pending" && d.expiresAt.toMillis() > now)
    .sort((a, b) => a.expiresAt.toMillis() - b.expiresAt.toMillis());

  const ended = sessionEnded || (connectedOnce && !mine);

  // Dibaca juga dari data setoran, supaya klaim dari tab atau perangkat lain ikut terhitung.
  const sinceStart = (deposits.data ?? []).filter((d) => d.binId === data.sampahId && sessionStart !== null);
  const claimed =
    claimedHere || sinceStart.some((d) => d.status === "claimed" && (d.claimedAt?.toMillis() ?? 0) >= sessionStart!);
  const lapsed = sinceStart.some(
    (d) =>
      (d.createdAt?.toMillis() ?? 0) >= sessionStart! &&
      (d.status === "expired" || (d.status === "pending" && d.expiresAt.toMillis() <= now)),
  );
  const ending = endings[claimed ? "claimed" : myPending.length > 0 ? "pending" : lapsed ? "expired" : unsentCount > 0 ? "unsent" : "empty"];
  const connecting = !ended && !needsFreshScan;

  async function disconnect(afterClaim = false) {
    if (!data) return;
    setBusy(true);
    try {
      if (afterClaim) setClaimedHere(true);
      setSessionEnded(true);
      await disconnectFromBin(data.sampahId);
      if (!afterClaim) toast.ok("Hubungan dengan stasiun diputus.");
    } catch {
      toast.error("Hubungan belum terputus. Coba lagi sebentar lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <PageTitle title={stationName(data.name)} className="mb-0">
        {data.location} · {tiers.map((t) => `${t.label} ${t.points}p`).join(" / ")}
      </PageTitle>

      <div className="grid items-center gap-5 sm:grid-cols-[10rem_1fr]">
        <BinArt percent={percent} className="mx-auto w-40" />
        <div className="grid gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Chip>ID {data.sampahId}</Chip>
            {mine && <Chip tone="denim">Akunmu Terhubung</Chip>}
            {taken && <Chip tone="danger">Dipakai Orang Lain</Chip>}
            {!session && <Chip tone="plain">Stasiun Bebas</Chip>}
          </div>
          <FillGauge percent={percent} label={`Isi ${stationName(data.name)}`} />
          <p className="text-sm text-ink-soft">
            {data.bottleCount} dari {data.capacityBottles} botol terisi.
          </p>
        </div>
      </div>

      {/* Kartu Setoran Menunggu Klaim (otomatis memutus hubungan setelah klaim berhasil) */}
      {myPending.length > 0 && (
        <section aria-labelledby="menunggu" className="grid gap-3">
          <h2 id="menunggu" className="text-3xl">
            Poin Siap Diklaim
          </h2>
          {myPending.map((d) => (
            <ClaimCard key={d.id} deposit={d} onDisconnect={() => disconnect(true)} />
          ))}
        </section>
      )}

      <AnimatePresence mode="wait">
        {mine && session && !sessionEnded ? (
          <motion.section
            key="mine"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            aria-labelledby="sesi"
            className="grid gap-4"
          >
            <div className="patch patch-denim grid gap-3 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-[12rem] flex-1">
                  <Chip tone="thread">Terhubung ke Stasiun</Chip>
                  <h2 id="sesi" className="mt-2 text-3xl sm:text-4xl">
                    Halo, {session.userName}
                  </h2>
                  <p className="mt-1.5 text-sm text-on-fill/90">
                    {myPending.length > 0 ? (
                      <>
                        Poinmu sudah dikirim. Tekan tombol <strong>Klaim &amp; Selesai</strong> di atas.
                      </>
                    ) : basket.length > 0 ? (
                      <>
                        Tambah botol lagi, atau tekan <strong>Kirim Klaim</strong> di layar stasiun. Setelah itu tombol{" "}
                        <strong>Klaim &amp; Selesai</strong> muncul di sini.
                      </>
                    ) : (
                      <>
                        Taruh botol satu per satu di alas sensor. Tombol <strong>Klaim &amp; Selesai</strong> baru muncul
                        setelah minimal 1 botol terdeteksi dan <strong>Kirim Klaim</strong> ditekan di layar stasiun.
                      </>
                    )}
                  </p>
                </div>
                <div className="rounded-full bg-card p-0.5 text-ink">
                  <Countdown
                    expiresAt={session.expiresAt}
                    totalMs={settings.sessionExpiryMinutes * 60_000}
                    size={60}
                    label="Sisa waktu sambungan"
                  />
                </div>
              </div>

              {basket.length > 0 && (
                <div className="grid gap-2 rounded-[14px] bg-card p-4 text-ink">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-black uppercase tracking-wider text-ink-soft">
                      Botol terdeteksi ({basket.length})
                    </p>
                    <Points value={basketPoints} size={18} className="text-lg" />
                  </div>
                  <ul className="divide-y divide-edge/25 text-sm">
                    {basket.map((b, i) => (
                      <li key={`${b.heightCm}-${i}`} className="flex items-center justify-between py-1.5">
                        <span>
                          Botol #{i + 1}: <strong>{b.heightCm.toFixed(1)} cm</strong> ({b.tier})
                        </span>
                        <span className="font-bold text-denim">+{b.points} poin</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-on-fill/85">
                <span>Batas waktu klaim setelah dikirim: {settings.depositExpiryMinutes} menit.</span>
                <Button
                  variant="ghost"
                  loading={busy}
                  onClick={() => disconnect(false)}
                  size="sm"
                  className="border-on-fill/40 text-on-fill hover:bg-on-fill/15"
                >
                  Putuskan hubungan
                </Button>
              </div>
            </div>

            {liveSensorFresh && liveSensorFresh.heightCm >= MIN_BOTTLE_CM && (
              <div className="patch patch-linen flex flex-wrap items-center justify-between gap-3 border-2 border-thread p-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Alas sensor membaca botol</p>
                  <p className="font-display text-2xl font-black leading-tight">
                    {liveSensorFresh.heightCm.toFixed(1)} cm · {liveSensorFresh.tier}
                  </p>
                </div>
                <Points value={liveSensorFresh.points} size={20} className="text-xl" />
              </div>
            )}
          </motion.section>
        ) : taken && session ? (
          <motion.section
            key="taken"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="patch patch-linen grid gap-3 border-2 border-danger p-6"
          >
            <Chip tone="danger">Akses Terkunci</Chip>
            <h2 className="text-3xl">Sedang dipakai {session.userName}</h2>
            <p className="text-ink-soft">
              Stasiun deteksi ini sedang terhubung dengan akun {session.userName}. Tunggu sampai sesinya selesai lalu scan
              ulang QR di layar stasiun.
            </p>
            <LinkButton href="/dashboard" variant="ghost" className="w-fit">
              Kembali ke Dashboard
            </LinkButton>
          </motion.section>
        ) : (
          // Tanpa opacity: kartu dan tombolnya harus terbaca penuh sejak frame pertama.
          <motion.section
            key="scan-required"
            initial={{ y: 12 }}
            animate={{ y: 0 }}
            exit={{ opacity: 0 }}
            className="patch grid gap-4 p-6"
          >
            <Chip tone={ended ? "denim" : "thread"}>
              {ended ? "Sesi Selesai" : connecting ? "Menghubungkan" : "Perlu Scan Ulang QR"}
            </Chip>
            <h2 className="text-3xl">
              {ended ? ending.title : connecting ? "Menghubungkan ke Stasiun..." : "Scan QR Stasiun untuk Terhubung"}
            </h2>
            {ended && ending.note && <p className="font-bold">{ending.note}</p>}
            {!connecting && (
              <p className="text-ink-soft">
                Demi antrean yang adil agar tidak berebutan koneksi, setiap sesi baru wajib memindai ulang QR di layar
                stasiun lewat menu Scan QR.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <LinkButton href="/scan" variant="thread" className="min-h-12 flex-1">
                Scan Ulang QR
              </LinkButton>
              <LinkButton href="/dashboard" variant="ghost" className="min-h-12">
                Ke Dashboard
              </LinkButton>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Dukungan opsional jika user memindai tiket QR sekali pakai secara langsung. */
function TicketClaimView({ ticketId }: { ticketId: string }) {
  const { user, profile } = useAuth();
  const depositDoc = useDoc<Deposit>(`deposits/${ticketId}`);
  const now = useNow(500);
  const [busy, setBusy] = useState(false);
  const expiredSentRef = useRef(false);

  const deposit = depositDoc.data;
  const isExpired =
    deposit !== null &&
    deposit !== undefined &&
    (deposit.status === "expired" || (deposit.status === "pending" && deposit.expiresAt.toMillis() <= now));

  useEffect(() => {
    if (!deposit || deposit.status !== "pending" || deposit.expiresAt.toMillis() > now) return;
    if (expiredSentRef.current) return;
    expiredSentRef.current = true;
    expireDeposit(ticketId).catch(() => {});
  }, [deposit, now, ticketId]);

  if (depositDoc.loading) return <LoadingBlock label="Memeriksa tiket QR..." />;
  if (depositDoc.error) return <ErrorState title="Tiket belum bisa dibuka">Periksa koneksi internetmu.</ErrorState>;
  if (!deposit) {
    return (
      <div className="mx-auto grid max-w-md gap-4">
        <ErrorState title="Tiket QR tidak ditemukan">Pastikan kamu scan QR terbaru dari stasiun.</ErrorState>
        <LinkButton href="/scan" variant="thread">
          Scan ulang
        </LinkButton>
      </div>
    );
  }

  const claimedByMe = deposit.status === "claimed" && deposit.userId === user?.uid;
  const claimedByOther = deposit.status === "claimed" && deposit.userId !== user?.uid;

  async function handleClaim() {
    if (!user) return;
    setBusy(true);
    try {
      const result = await claimDeposit(user.uid, ticketId, profile?.name);
      useCelebration.getState().fire(`+${result.points}`, `poin masuk dari ${stationName(deposit?.binName ?? "Twist & Tally")}`);
    } catch (error) {
      toast.error(error instanceof ActionError ? error.message : "Klaim gagal. Coba lagi sebentar lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-md gap-5">
      <PageTitle title="Klaim Poin Botol" className="mb-0">
        {stationName(deposit.binName)}
      </PageTitle>
      {claimedByMe ? (
        <div className="patch patch-denim relative grid gap-4 overflow-hidden p-6 text-center">
          <Burst count={14} />
          <Chip tone="thread">Berhasil Diklaim</Chip>
          <p className="font-display text-3xl font-black">+{deposit.points} Poin Masuk</p>
          <LinkButton href="/dashboard" variant="thread">
            Lihat Saldo di Dashboard
          </LinkButton>
        </div>
      ) : claimedByOther ? (
        <ErrorState title="QR Ini Sudah Diklaim Orang Lain">
          Satu tiket hanya bisa diklaim oleh orang pertama.
        </ErrorState>
      ) : isExpired ? (
        <ErrorState title="QR Sudah Hangus">Batas waktu klaim telah habis.</ErrorState>
      ) : (
        <article className="receipt grid gap-4 px-6 pb-9 pt-5">
          <div className="flex items-center justify-between gap-4">
            <Chip tone="denim">Tiket Siap Diklaim</Chip>
            <Countdown expiresAt={deposit.expiresAt} totalMs={totalMs(deposit)} size={56} label="Batas klaim" />
          </div>
          <Points value={deposit.points} size={24} className="text-3xl" />
          <Button variant="thread" loading={busy} onClick={handleClaim} className="min-h-14 w-full text-lg">
            Klaim +{deposit.points} Poin
          </Button>
        </article>
      )}
    </div>
  );
}
