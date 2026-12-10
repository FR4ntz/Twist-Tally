"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { categoryLabel, formatNumber } from "@/lib/format";
import { useCollection, useDoc, useVisitorInfo } from "@/lib/hooks";
import { MIN_BOTTLE_CM, sortTiers, withDefaults } from "@/lib/points";
import type { Bin, PointsSettings, Reward } from "@/lib/types";
import heroStationImg from "@/public/images/hero-recycle-station.jpg";
import { AboutSection } from "./about-section";
import { BinArt } from "./bin-art";
import { BottleTrio } from "./bottle-art";
import { FabricBackdrop } from "./fabric-backdrop";
import { Icon, KainMark } from "./icons";
import { Logo } from "./logo";
import { Mascot } from "./mascot";
import { Button, Chip, LinkButton, Points } from "./ui";

const DEMO_CAPACITY = 12;
const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function Landing() {
  const { user, profile, loading, isAdmin } = useAuth();
  const member = !loading && user !== null && profile !== null;

  const settingsDoc = useDoc<PointsSettings>("settings/points");
  const { bottleRules } = useVisitorInfo();
  const rewards = useCollection<Reward>({ path: "rewards", orderBy: ["pointsCost", "asc"], limit: 12 });
  const bins = useCollection<Bin>({ path: "bins" });

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  const settings = withDefaults(settingsDoc.data);
  const tiers = sortTiers(settings.tiers);
  const catalog = (rewards.data ?? []).filter((r) => r.active).slice(0, 3);
  const totalCommunityBottles = (bins.data ?? []).reduce((sum, b) => sum + b.totalBottles, 0);
  const totalPointsIssued = (bins.data ?? []).reduce((sum, b) => sum + (b.pointsIssued ?? 0), 0);
  const activeBinsCount = bins.data?.length ?? 0;
  // Angka menit baru ditulis setelah pengaturan admin terbaca, supaya nilai bawaan tidak sempat tampil.
  const expiryMinutes = settingsDoc.loading || settingsDoc.error ? null : settings.depositExpiryMinutes;
  const claimWindow = expiryMinutes === null ? "sebelum waktunya habis" : `dalam ${expiryMinutes} menit`;

  const steps = [
    {
      title: "Scan QR di stasiun botol",
      body: "Buka web ini di HP, masuk ke akunmu, tekan Scan QR, lalu arahkan kamera ke QR di layar stasiun.",
    },
    {
      title: "Taruh satu atau banyak botol",
      body: `Sensor pengukur tinggi botol otomatis membaca tiap botol dan langsung menghitung poinnya. ${bottleRules}`.trim(),
    },
    {
      title: "Klaim poinmu",
      body: `Tekan Kirim Klaim di layar stasiun, lalu klaim di HP-mu ${claimWindow} sejak dikirim. Akunmu hanya tersambung sementara selama setor, lalu otomatis putus biar orang lain bisa gantian.`,
    },
    {
      title: "Tukar jadi produk daur ulang",
      body: "Pilih hadiah di katalog, tukar poinmu, dan tunjukkan kode voucher ke admin. Tempat ambilnya ada di bagian Tentang.",
    },
  ];

  return (
    <div className="min-h-dvh overflow-x-clip">
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="fixed inset-x-0 top-0 z-50 h-1 origin-left bg-thread"
      />

      <header className="sticky top-0 z-40 border-b border-edge/30 bg-paper/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-1.5 sm:px-6">
          <Logo href="/" />

          <nav aria-label="Navigasi utama" className="flex items-center gap-5 text-sm font-bold text-ink-soft">
            <a href="#cara-kerja" className="hidden min-h-11 items-center transition-colors hover:text-ink md:inline-flex">
              Cara kerja
            </a>
            <a href="#simulasi" className="hidden min-h-11 items-center transition-colors hover:text-ink md:inline-flex">
              Simulasi
            </a>
            {catalog.length > 0 && (
              <a href="#hadiah" className="hidden min-h-11 items-center transition-colors hover:text-ink md:inline-flex">
                Hadiah
              </a>
            )}
            <a href="#tentang" className="hidden min-h-11 items-center transition-colors hover:text-ink md:inline-flex">
              Tentang
            </a>
            <Link
              href={member ? "/dashboard" : "/masuk"}
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[10px] border-2 border-ink bg-ink px-3.5 text-paper transition hover:-translate-y-0.5 hover:brightness-115"
            >
              {member ? (
                "Dashboard"
              ) : (
                <>
                  Masuk<span className="max-[22.4rem]:sr-only">&nbsp;/ Daftar</span>
                </>
              )}
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero dengan latar gelombang animasi lembut & ilustrasi stasiun daur ulang botol */}
      <section className="gingham relative overflow-hidden border-b border-edge/30">
        <FabricBackdrop variant="hero" />

        <div className="relative z-10 mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:gap-8 sm:px-6 sm:py-12 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:py-16">
          {/* Hero tanpa animasi opacity: animasinya terputar lagi sepulang dari halaman lain dan tampak memudar. */}
          <motion.div
            initial={{ y: 18 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.45, ease: SMOOTH_EASE }}
            className="patch p-5 sm:p-8"
          >
            <Chip tone="denim">Daur Ulang Botol Pintar</Chip>
            <h1 className="mt-3 text-[2.25rem] leading-[0.98] sm:text-5xl lg:text-6xl">
              Botol bekasmu bisa ditukar jadi produk daur ulang.
            </h1>
            <p className="mt-3 max-w-xl text-base text-ink-soft sm:mt-4 sm:text-lg">
              Scan QR di stasiun Twist &amp; Tally, biarkan sensor mengukur tinggi botolmu, kumpulkan poinnya, lalu tukar
              dengan hadiah. Cukup lewat browser HP, tanpa install aplikasi.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {member ? (
                <>
                  <LinkButton href="/dashboard" variant="thread">
                    Buka Dashboard
                  </LinkButton>
                  <LinkButton href="/scan" variant="ghost">
                    <Icon name="scan" size={20} />
                    Scan QR Stasiun
                  </LinkButton>
                </>
              ) : (
                <>
                  <LinkButton href="/masuk?mode=daftar" variant="thread">
                    Buat akun dan mulai kumpulkan poin
                  </LinkButton>
                  <LinkButton href="/masuk" variant="ghost">
                    Sudah punya akun? Masuk
                  </LinkButton>
                </>
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12, ease: SMOOTH_EASE }}
            className="relative mx-auto w-full max-w-md"
          >
            <div className="patch overflow-hidden p-3 shadow-lg">
              <div className="overflow-hidden rounded-[12px] bg-paper">
                <Image
                  src={heroStationImg}
                  alt="Ilustrasi tempat sampah pintar Twist & Tally mengumpulkan botol minuman plastik dan menghasilkan poin hadiah"
                  priority
                  className="h-auto w-full object-cover"
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 px-1 pb-1">
                <span className="text-xs font-bold text-ink-soft">Sensor Ukur Tinggi Otomatis</span>
                <Points value={40} size={18} className="text-sm" />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section id="cara-kerja" className="mx-auto max-w-5xl scroll-mt-16 px-4 py-10 sm:px-6 sm:py-14">
        {activeBinsCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4, ease: SMOOTH_EASE }}
            className="mb-10 grid gap-3 sm:mb-12 sm:grid-cols-3 sm:gap-4"
          >
            <div className="patch patch-denim p-4 sm:p-5">
              <p className="text-sm text-on-fill/85">Botol terkumpul bersama</p>
              <p className="mt-1 font-display text-4xl font-black leading-none sm:text-5xl">{formatNumber(totalCommunityBottles)}</p>
            </div>
            <div className="patch patch-linen p-4 sm:p-5">
              <p className="text-sm text-ink-soft">Poin diterbitkan sensor</p>
              <p className="mt-1 font-display text-4xl font-black leading-none sm:text-5xl">{formatNumber(totalPointsIssued)}</p>
            </div>
            <a href="#lokasi" className="patch block p-4 sm:p-5">
              <span className="block text-sm text-ink-soft">Stasiun aktif</span>
              <span className="mt-1 block font-display text-4xl font-black leading-none sm:text-5xl">{formatNumber(activeBinsCount)}</span>
              <span className="mt-1 block text-sm font-bold underline underline-offset-4">Lihat lokasinya</span>
            </a>
          </motion.div>
        )}

        <div className="grid gap-6 sm:gap-8 lg:grid-cols-[1fr_1.35fr] lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4, ease: SMOOTH_EASE }}
            className="grid gap-5 sm:gap-6 md:pl-10 lg:pl-0"
          >
            <div className="relative pt-[4.75rem] md:pt-0">
              {/* Mobile: mengintip dari atas tepi kartu (tidak terpotong layar); Tablet/Desktop: mengintip dari samping kiri kartu */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ type: "spring", stiffness: 170, damping: 16, delay: 0.1 }}
                className="pointer-events-none absolute left-5 top-0 z-0 origin-bottom -rotate-6 md:-left-11 md:top-2 md:origin-[80%_80%] md:-rotate-[18deg]"
              >
                <Mascot pose="peek" size={160} mobileSize={128} float={false} />
              </motion.div>

              <div className="patch relative z-10 p-5 sm:p-6">
                <h2 className="text-3xl sm:text-5xl">Dari botol sampai poin</h2>
                <p className="mt-2 max-w-md text-sm text-ink-soft sm:mt-2.5 sm:text-base">
                  Alur ringkas dari stasiun ke ponselmu, lalu badan dan tutup botolnya dipres panas jadi produk daur ulang.
                </p>
              </div>
            </div>

            <BottleTrio scale={0.72} className="py-1 sm:py-2" />
          </motion.div>

          <ol className="relative grid gap-5">
            <span aria-hidden="true" className="absolute bottom-6 left-[18px] top-6 w-0.5 bg-edge/35" />
            {steps.map((step, i) => (
              <motion.li
                key={step.title}
                initial={{ opacity: 0, x: 16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.38, delay: i * 0.06, ease: SMOOTH_EASE }}
                className="patch relative flex items-start gap-4 p-4"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-fill font-display text-lg font-black text-on-fill">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-2xl">{step.title}</h3>
                  <p className="mt-1 text-sm text-ink-soft sm:text-base">{step.body}</p>
                </div>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      <Calculator tiers={tiers} claimWindow={claimWindow} />

      {catalog.length > 0 && (
        <section id="hadiah" className="mx-auto max-w-5xl scroll-mt-16 px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-3xl sm:text-4xl">Hadiah yang bisa kamu tukar</h2>
            <Link href={member ? "/tukar" : "/katalog"} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
              Lihat seluruh katalog
            </Link>
          </div>
          <ul className="mt-5 grid gap-4 sm:mt-6 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.map((reward, i) => (
              <motion.li
                key={reward.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: i * 0.06, ease: SMOOTH_EASE }}
                whileHover={{ y: -4 }}
                className="patch flex flex-col gap-2 p-5"
              >
                {reward.imageUrl && (
                  // Alamat gambar diisi admin dan bisa dari host mana pun, jadi tidak lewat next/image.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={reward.imageUrl}
                    alt={reward.name}
                    width={320}
                    height={200}
                    loading="lazy"
                    className="aspect-[8/5] w-full rounded-[10px] bg-paper-deep object-cover"
                  />
                )}
                <span className="text-xs font-bold text-ink-soft">{categoryLabel(reward.category)}</span>
                <span className="font-display text-2xl font-black leading-tight">{reward.name}</span>
                <Points value={reward.pointsCost} className="mt-auto pt-2" />
              </motion.li>
            ))}
          </ul>
        </section>
      )}

      <AboutSection bins={bins.data ?? []} binsLoading={bins.loading} claimWindow={claimWindow} />

      <footer className="border-t border-edge/30 px-4 py-8 text-sm text-ink-soft sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Mascot pose="calm" size={96} float={false} />
            <p>Twist &amp; Tally, proyek mahasiswa lintas prodi.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-x-6 font-bold text-ink">
            <Link href="/credit" className="inline-flex min-h-11 items-center underline underline-offset-4">
              Credit Tim
            </Link>
            {isAdmin && (
              <Link href="/admin" className="inline-flex min-h-11 items-center underline underline-offset-4">
                Panel admin
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

function Calculator({ tiers, claimWindow }: { tiers: ReturnType<typeof sortTiers>; claimWindow: string }) {
  const [dropped, setDropped] = useState<number[]>([]);
  const [dropId, setDropId] = useState(0);
  const [claimed, setClaimed] = useState<number | null>(null);
  const full = dropped.length >= DEMO_CAPACITY;
  const total = dropped.reduce((sum, i) => sum + (tiers[i]?.points ?? 0), 0);

  function add(tierIndex: number) {
    if (full) return;
    setClaimed(null);
    setDropped((list) => [...list, tierIndex]);
    setDropId((n) => n + 1);
  }

  function claim() {
    setClaimed(total);
    setDropped([]);
  }

  return (
    <section id="simulasi" aria-labelledby="coba" className="relative scroll-mt-16 overflow-hidden border-y border-edge/30 bg-paper-deep/90">
      <FabricBackdrop variant="subtle" />
      <div className="relative z-10 mx-auto grid max-w-5xl gap-6 px-4 py-9 sm:gap-8 sm:px-6 sm:py-12 md:grid-cols-[auto_1fr] md:items-center">
        <BinArt percent={Math.round((dropped.length / DEMO_CAPACITY) * 100)} drop={dropId > 0 ? { id: dropId } : null} className="mx-auto w-48 sm:w-56 md:w-64" />
        <div>
          <h2 id="coba" className="text-3xl sm:text-4xl">
            Coba setor botol
          </h2>
          <p className="mt-2 max-w-xl text-sm text-ink-soft sm:text-base">
            Pilih ukuran botol untuk menjatuhkannya ke tempat sampah. Poin dihitung dari tinggi botol dengan aturan yang
            sama seperti sensor sungguhan.
          </p>

          <ul className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
            {tiers.map((tier, i) => (
              <li key={tier.label}>
                <motion.button
                  type="button"
                  whileHover={full ? undefined : { y: -4 }}
                  whileTap={full ? undefined : { scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 320, damping: 22 }}
                  onClick={() => add(i)}
                  disabled={full}
                  className="patch flex min-h-28 w-full flex-col items-center justify-end gap-1 px-1.5 pb-3 pt-2 text-center disabled:opacity-50 sm:min-h-32 sm:px-2"
                >
                  <span className="text-ink-soft">
                    <Icon name="bottle" size={26 + i * 12} />
                  </span>
                  <span className="font-display text-lg font-black leading-none sm:text-xl">{tier.label}</span>
                  <span className="text-[11px] leading-tight text-ink-soft sm:text-xs">
                    {tier.upToCm === null
                      ? `> ${tiers[i - 1]?.upToCm ?? 0} cm`
                      : i === 0
                        ? `${MIN_BOTTLE_CM}-${tier.upToCm} cm`
                        : `${(tiers[i - 1]?.upToCm ?? 0) + 1}-${tier.upToCm} cm`}
                  </span>
                  <Points value={tier.points} size={15} className="text-xs sm:text-sm" />
                  <span className="sr-only">. Tambah satu botol {tier.label.toLowerCase()}</span>
                </motion.button>
              </li>
            ))}
          </ul>

          <div className="patch mt-5 flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5" aria-live="polite">
            <div className="flex items-center gap-3.5 sm:gap-4">
              {total > 0 || claimed !== null ? (
                <Mascot pose="cheer" size={114} mobileSize={86} float={false} />
              ) : (
                <Mascot pose="ready" size={114} mobileSize={86} float={false} />
              )}
              <div>
                <p className="text-sm text-ink-soft">
                  {claimed !== null
                    ? "Berhasil diklaim. Ini simulasi, jadi tidak masuk ke akun."
                    : dropped.length === 0
                    ? "Belum ada botol di dalam."
                    : full
                      ? "Tempat sampah penuh. Kosongkan untuk mencoba lagi."
                      : `${dropped.length} botol di dalam`}
                </p>
                <AnimatePresence mode="popLayout">
                  <motion.p
                    key={claimed ?? total}
                    initial={{ y: -10, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="flex items-center gap-2 font-display text-4xl font-black leading-none sm:text-5xl"
                  >
                    <KainMark size={26} className="text-thread [--kain-line:#2a1b00]" />
                    {claimed ?? total}
                    <span className="text-lg font-bold sm:text-xl">poin</span>
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
              <Button variant="thread" size="sm" disabled={total === 0} onClick={claim}>
                {total > 0 ? `Klaim ${total} poin` : "Klaim poin"}
              </Button>
              <Button variant="ghost" size="sm" disabled={dropped.length === 0} onClick={() => setDropped([])}>
                Kosongkan
              </Button>
            </div>
          </div>
          <p className="mt-3 text-sm text-ink-soft">
            Di stasiun asli, tombol klaim muncul di HP-mu setelah kamu menekan Kirim Klaim di layar stasiun. Poin hangus bila tidak diklaim {claimWindow}.
          </p>
        </div>
      </div>
    </section>
  );
}
