"use client";

import { useAuth } from "@/lib/auth-context";
import { categoryLabel } from "@/lib/format";
import { useCollection, useVisitorInfo } from "@/lib/hooks";
import type { Reward } from "@/lib/types";
import { Logo } from "./logo";
import { Chip, EmptyState, ErrorState, LinkButton, LoadingBlock, PageTitle, Points } from "./ui";

/** Katalog yang bisa dilihat tanpa akun. Menukar tetap lewat /tukar setelah masuk. */
export function CatalogView() {
  const { user, profile, loading } = useAuth();
  const member = !loading && user !== null && profile !== null;
  const rewards = useCollection<Reward>({ path: "rewards", orderBy: ["pointsCost", "asc"], limit: 100 });
  const { pickupPlace } = useVisitorInfo();
  const active = (rewards.data ?? []).filter((r) => r.active);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-edge/30 bg-paper/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-1.5 sm:px-6">
          <Logo href="/" />
          <LinkButton href="/" variant="ghost" size="sm">
            Kembali
          </LinkButton>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <PageTitle title="Katalog hadiah" className="mb-4">
          Lihat dulu hadiahnya. Akun baru diperlukan saat kamu mau menukar poin.
        </PageTitle>
        <LinkButton href={member ? "/tukar" : "/masuk?next=%2Ftukar"} variant="thread" className="mb-6">
          {member ? "Tukar poinmu" : "Masuk / Daftar untuk menukar"}
        </LinkButton>

        {rewards.loading ? (
          <LoadingBlock label="Memuat katalog hadiah..." />
        ) : rewards.error ? (
          <ErrorState title="Katalog belum bisa dimuat">Periksa koneksi internetmu, lalu buka ulang halaman ini.</ErrorState>
        ) : active.length === 0 ? (
          <EmptyState title="Katalog hadiah masih kosong">Admin belum menambahkan hadiah.</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {active.map((reward, i) => (
              <li key={reward.id} className="patch flex flex-col gap-2 p-5">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink-soft">{categoryLabel(reward.category)}</span>
                  {reward.isSample && <Chip>Contoh</Chip>}
                </span>
                {reward.imageUrl && (
                  // Alamat gambar diisi admin dan bisa dari host mana pun, jadi tidak lewat next/image.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={reward.imageUrl}
                    alt={reward.name}
                    width={320}
                    height={200}
                    loading={i < 3 ? "eager" : "lazy"}
                    className="aspect-[8/5] w-full rounded-[10px] bg-paper-deep object-cover"
                  />
                )}
                <h2 className="text-2xl leading-tight">{reward.name}</h2>
                {reward.description && <p className="text-sm text-ink-soft">{reward.description}</p>}
                <span className="mt-auto flex items-center justify-between gap-2 pt-2">
                  <Points value={reward.pointsCost} size={20} className="text-xl" />
                  {reward.stock <= 0 && <Chip tone="danger">Stok habis</Chip>}
                </span>
              </li>
            ))}
          </ul>
        )}

        {pickupPlace && (
          <p className="mt-6 whitespace-pre-line text-sm text-ink-soft">
            <strong className="text-ink">Ambil hadiah:</strong> {pickupPlace}
          </p>
        )}
      </main>
    </div>
  );
}
