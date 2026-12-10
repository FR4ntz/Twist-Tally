"use client";

import { stationName } from "@/lib/format";
import { useVisitorInfo } from "@/lib/hooks";
import type { Bin, WithId } from "@/lib/types";
import { Icon } from "./icons";

/** Bagian "Tentang" di halaman awal: lokasi stasiun, tempat ambil hadiah, dan tanya jawab singkat. */
export function AboutSection({
  bins,
  binsLoading,
  claimWindow,
}: {
  bins: WithId<Bin>[];
  binsLoading: boolean;
  claimWindow: string;
}) {
  const info = useVisitorInfo();
  const pickup = info.loading
    ? "Memuat..."
    : info.pickupPlace || "Tempat pengambilan belum diumumkan. Kode vouchermu tetap tersimpan di menu Riwayat.";

  const faq = [
    {
      q: "Perlu install aplikasi?",
      a: "Tidak. Cukup buka web ini di browser HP, misalnya Chrome atau Safari.",
    },
    {
      q: "Bagaimana cara scan QR-nya?",
      a: "Masuk ke akunmu, tekan Scan QR di web ini, izinkan kamera, lalu arahkan ke QR di layar stasiun. Memindai dengan aplikasi kamera bawaan HP tidak menyambungkan akunmu. Kalau kamera bermasalah, ketik ID Stasiun yang tertulis di atas QR.",
    },
    {
      q: "Botol apa yang bisa disetor?",
      a: ["Botol minuman plastik bening, misalnya botol air mineral.", info.bottleRules].filter(Boolean).join(" "),
    },
    {
      q: "Bagaimana poinnya masuk ke akunku?",
      a: `Setelah botol terukur, tekan Kirim Klaim di layar stasiun, lalu tekan tombol klaim di HP-mu ${claimWindow}. Lewat dari itu poinnya hangus.`,
    },
    {
      q: "Bagaimana mengambil hadiahnya?",
      a: "Tukar poin di menu Tukar, lalu tunjukkan kode voucher ke admin di tempat pengambilan hadiah. Hari dan jamnya tercatat di voucher saat hadiah diserahkan.",
    },
  ];

  return (
    <section id="tentang" aria-labelledby="judul-tentang" className="scroll-mt-16 border-t border-edge/30 px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <h2 id="judul-tentang" className="text-3xl sm:text-4xl">
          Tentang Twist &amp; Tally
        </h2>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Proyek mahasiswa lintas prodi. Badan dan tutup botol yang terkumpul dicacah lalu dipres panas menjadi merchandise.
        </p>

        <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-[1fr_1.35fr] lg:items-start">
          <div id="lokasi" className="patch scroll-mt-20 p-5">
            <h3 className="text-2xl">Lokasi stasiun &amp; ambil hadiah</h3>

            <p className="mt-4 text-sm font-bold">Stasiun setor botol</p>
            {binsLoading ? (
              <p className="mt-1 text-sm text-ink-soft">Memuat lokasi...</p>
            ) : bins.length > 0 ? (
              <ul className="mt-1 divide-y divide-edge/25">
                {bins.map((bin) => (
                  <li key={bin.id} className="py-2">
                    <span className="block break-words font-bold">{stationName(bin.name)}</span>
                    <span className="block break-words text-sm text-ink-soft">{bin.location}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-ink-soft">Daftar stasiun belum bisa ditampilkan.</p>
            )}

            <p className="mt-4 text-sm font-bold">Ambil hadiah</p>
            <p className="mt-1 whitespace-pre-line break-words text-sm text-ink-soft">{pickup}</p>
          </div>

          <div>
            <h3 className="text-2xl">Tanya jawab</h3>
            <div className="mt-3 grid gap-2">
              {faq.map((item) => (
                <details key={item.q} className="group rounded-[12px] border border-edge/40 bg-card">
                  <summary className="flex min-h-12 list-none items-center justify-between gap-3 px-4 py-2 font-bold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <Icon name="forward" size={16} className="shrink-0 transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="px-4 pb-4 text-sm text-ink-soft">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
