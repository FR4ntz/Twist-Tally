"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { formatDateTime, groupCode, inDateRange, stationName } from "@/lib/format";
import { useCollection, useNow } from "@/lib/hooks";
import type { LedgerEntry, Redemption, WithId } from "@/lib/types";
import { useMyDeposits } from "./claims";
import { Icon } from "./icons";
import { LedgerRow, StatusChip, VoucherSheet } from "./rows";
import { Button, Chip, EmptyState, ErrorState, Field, LinkButton, LoadingBlock, PageTitle, Points, Tabs } from "./ui";

type Tab = "poin" | "setoran" | "voucher";

/** Batas data yang dimuat per daftar; filter tanggal hanya menyaring yang sudah dimuat. */
const LOAD_LIMIT = 100;

export function HistoryView({ embedded = false }: { embedded?: boolean }) {
  const { profile } = useAuth();
  const uid = profile?.id ?? null;
  const [tab, setTab] = useState<Tab>("poin");
  const [open, setOpen] = useState<WithId<Redemption> | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const ledger = useCollection<LedgerEntry>(
    uid ? { path: `users/${uid}/ledger`, orderBy: ["createdAt", "desc"], limit: LOAD_LIMIT } : null,
  );
  const deposits = useMyDeposits(uid);
  const now = useNow(5000);
  const redemptions = useCollection<Redemption>(uid ? { path: "redemptions", where: [["uid", "==", uid]] } : null);

  const myDeposits = [...(deposits.data ?? [])].sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  const vouchers = [...(redemptions.data ?? [])].sort(
    (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0),
  );

  const filtering = Boolean(from || to);
  const reversed = Boolean(from && to && from > to);
  const matches = (entry: { createdAt: Parameters<typeof inDateRange>[0] }) => inDateRange(entry.createdAt, from, to);
  const shownLedger = (ledger.data ?? []).filter(matches);
  const shownDeposits = myDeposits.filter(matches);
  const shownVouchers = vouchers.filter(matches);
  const loaded = { poin: ledger.data?.length ?? 0, setoran: myDeposits.length, voucher: vouchers.length }[tab];

  function clearFilter() {
    setFrom("");
    setTo("");
  }

  const noneInRange = (
    <EmptyState
      title="Tidak ada catatan pada tanggal itu"
      action={
        <Button size="sm" onClick={clearFilter}>
          Tampilkan semua
        </Button>
      }
    >
      Ganti rentang tanggalnya, atau tampilkan semua catatan.
    </EmptyState>
  );

  return (
    <div>
      <PageTitle as={embedded ? "h2" : "h1"} title="Riwayat" />
      <Tabs
        label="Jenis riwayat"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "poin", label: "Poin" },
          { id: "setoran", label: "Setoran" },
          { id: "voucher", label: "Voucher" },
        ]}
      />

      {(loaded > 0 || filtering) && (
        <fieldset className="mt-4 flex flex-wrap items-start gap-3">
          <legend className="sr-only">Saring menurut tanggal</legend>
          <div className="min-w-[9.5rem] flex-1 sm:max-w-48">
            <Field label="Dari tanggal" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="min-w-[9.5rem] flex-1 sm:max-w-48">
            <Field
              label="Sampai tanggal"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              error={reversed ? "Lebih awal dari tanggal mulai." : null}
            />
          </div>
          {filtering && (
            <Button variant="ghost" size="sm" className="mt-[1.9rem]" onClick={clearFilter}>
              Hapus filter
            </Button>
          )}
          {filtering && loaded >= LOAD_LIMIT && (
            <p className="w-full text-sm text-ink-soft">Hanya {LOAD_LIMIT} catatan yang dimuat, jadi hasilnya bisa belum lengkap.</p>
          )}
        </fieldset>
      )}

      <div className="mt-5" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "poin" &&
          (ledger.loading ? (
            <LoadingBlock label="Memuat riwayat poin..." />
          ) : ledger.error ? (
            <ErrorState title="Riwayat poin belum bisa dimuat">Periksa koneksi internetmu, lalu buka ulang halaman ini.</ErrorState>
          ) : shownLedger.length > 0 ? (
            <ul className="receipt divide-y divide-edge/20 px-5 pb-7 pt-2">
              {shownLedger.map((entry) => (
                <LedgerRow key={entry.id} entry={entry} />
              ))}
            </ul>
          ) : loaded > 0 ? (
            noneInRange
          ) : (
            <EmptyState
              title="Belum ada poin yang tercatat"
              action={
                <LinkButton href="/scan" size="sm">
                  Scan QR tempat sampah
                </LinkButton>
              }
            >
              Setoran dan penukaran poin akan tampil di sini, urut dari yang terbaru.
            </EmptyState>
          ))}

        {tab === "setoran" &&
          (deposits.loading ? (
            <LoadingBlock label="Memuat setoran sensor..." />
          ) : deposits.error ? (
            <ErrorState title="Setoran belum bisa dimuat">Periksa koneksi internetmu, lalu buka ulang halaman ini.</ErrorState>
          ) : shownDeposits.length > 0 ? (
            <ul className="grid gap-3">
              {shownDeposits.map((d) => {
                const hangus = d.status === "expired" || (d.status === "pending" && d.expiresAt.toMillis() <= now);
                return (
                  <li key={d.id} className="patch flex items-center gap-4 p-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-[10px] bg-paper-deep">
                      <Icon name="bottle" size={24} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-bold leading-snug">
                        {d.bottleCount} botol di {stationName(d.binName)}
                      </span>
                      <span className="block text-sm text-ink-soft">
                        {d.binId} · {formatDateTime(d.createdAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5">
                      <Chip tone={d.status === "claimed" ? "denim" : hangus ? "danger" : "thread"}>
                        {d.status === "claimed" ? "Diklaim" : hangus ? "Hangus" : "Menunggu klaim"}
                      </Chip>
                      <Points value={d.points} size={16} className="text-sm" />
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : loaded > 0 ? (
            noneInRange
          ) : (
            <EmptyState
              title="Belum ada setoran dari sensor"
              action={
                <LinkButton href="/scan" size="sm">
                  Scan QR tempat sampah
                </LinkButton>
              }
            >
              Setiap kali sensor mencatat botolmu, setorannya muncul di sini, termasuk yang hangus karena tidak diklaim tepat waktu.
            </EmptyState>
          ))}

        {tab === "voucher" &&
          (redemptions.loading ? (
            <LoadingBlock label="Memuat voucher..." />
          ) : redemptions.error ? (
            <ErrorState title="Voucher belum bisa dimuat">Periksa koneksi internetmu, lalu buka ulang halaman ini.</ErrorState>
          ) : shownVouchers.length > 0 ? (
            <ul className="grid gap-3">
              {shownVouchers.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(v)}
                    className="patch flex w-full items-center gap-4 p-4 text-left hover:-translate-y-0.5"
                  >
                    <span className="grid size-12 shrink-0 place-items-center rounded-[10px] bg-paper-deep">
                      <Icon name="tag" size={24} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-display text-2xl font-black leading-tight">{v.rewardName}</span>
                      <span className="block text-sm text-ink-soft">
                        {groupCode(v.code)} · {formatDateTime(v.createdAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5">
                      <StatusChip status={v.status} />
                      <Points value={v.cost} size={16} className="text-sm" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : loaded > 0 ? (
            noneInRange
          ) : (
            <EmptyState
              title="Belum ada voucher"
              action={
                <LinkButton href="/tukar" size="sm">
                  Lihat katalog hadiah
                </LinkButton>
              }
            >
              Voucher muncul di sini setelah kamu menukar poin dengan hadiah.
            </EmptyState>
          ))}
      </div>

      <VoucherSheet redemption={open ? (vouchers.find((v) => v.id === open.id) ?? open) : null} onClose={() => setOpen(null)} />
    </div>
  );
}
