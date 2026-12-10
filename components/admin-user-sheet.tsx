"use client";

import { useState, type FormEvent } from "react";
import { ActionError, adjustPoints } from "@/lib/actions";
import { useAuth } from "@/lib/auth-context";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useCollection, useNow } from "@/lib/hooks";
import type { Deposit, LedgerEntry, UserDoc, WithId } from "@/lib/types";
import { toast } from "./providers";
import { DepositStatusChip, LedgerRow } from "./rows";
import { Button, Chip, EmptyState, ErrorState, Field, LoadingBlock, Points, Sheet, Tabs } from "./ui";

const DEPOSIT_LIMIT = 500;

type Tab = "setoran" | "poin" | "koreksi";

export function AdminUserSheet({
  user,
  isAdmin,
  onClose,
}: {
  user: WithId<UserDoc> | null;
  isAdmin: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet open={user !== null} onClose={onClose} title={user?.name ?? "Pengguna"}>
      {user && <Detail key={user.id} user={user} isAdmin={isAdmin} />}
    </Sheet>
  );
}

function Detail({ user, isAdmin }: { user: WithId<UserDoc>; isAdmin: boolean }) {
  const [tab, setTab] = useState<Tab>("setoran");
  const now = useNow(5000);
  const deposits = useCollection<Deposit>({ path: "deposits", where: [["userId", "==", user.id]], limit: DEPOSIT_LIMIT });
  const ledger = useCollection<LedgerEntry>({ path: `users/${user.id}/ledger`, orderBy: ["createdAt", "desc"], limit: 100 });

  const sorted = [...(deposits.data ?? [])].sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  const claimed = sorted.filter((d) => d.status === "claimed").reduce((sum, d) => sum + d.points, 0);
  const comparable = !deposits.loading && !deposits.error && sorted.length < DEPOSIT_LIMIT;
  const gap = comparable ? user.lifetimePoints - claimed : 0;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        <Chip tone={isAdmin ? "thread" : "plain"}>{isAdmin ? "Admin" : "Pengguna"}</Chip>
        <span className="min-w-0 break-all">{user.email}</span>
      </div>

      <dl className="grid grid-cols-3 gap-2 rounded-[10px] bg-paper-deep p-3 text-center text-sm">
        {[
          ["Saldo", user.points],
          ["Sepanjang masa", user.lifetimePoints],
          ["Botol", user.totalBottles],
        ].map(([label, value]) => (
          // justify-between menjaga angka tetap sejajar saat salah satu label turun dua baris.
          <div key={label} className="flex flex-col justify-between">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="text-xl font-black tabular-nums">{formatNumber(Number(value))}</dd>
          </div>
        ))}
      </dl>

      {gap !== 0 && (
        <p className="rounded-[10px] border-2 border-thread bg-paper-deep px-3.5 py-2.5 text-sm">
          Setoran tersimpan yang sudah diklaim berjumlah {formatNumber(claimed)} poin, selisih{" "}
          {formatNumber(Math.abs(gap))} dari poin sepanjang masa. Selisih ini tidak punya dokumen setoran, misalnya karena
          diisi lewat Firebase Console atau setorannya dihapus.
        </p>
      )}

      <Tabs
        label="Detail pengguna"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "setoran", label: "Setoran" },
          { id: "poin", label: "Riwayat poin" },
          { id: "koreksi", label: "Koreksi poin" },
        ]}
      />

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "setoran" &&
          (deposits.loading ? (
            <LoadingBlock label="Memuat setoran..." />
          ) : deposits.error ? (
            <ErrorState title="Setoran belum bisa dimuat">Periksa koneksi internet, lalu buka ulang detail ini.</ErrorState>
          ) : sorted.length === 0 ? (
            <EmptyState title="Belum ada setoran">Setoran muncul setelah sensor mencatat botol untuk akun ini.</EmptyState>
          ) : (
            <ul className="divide-y divide-edge/25">
              {sorted.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block break-words font-bold">
                      {d.bottleCount} botol · {d.binName}
                    </span>
                    <span className="block text-sm text-ink-soft">{formatDateTime(d.createdAt)}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <DepositStatusChip deposit={d} now={now} />
                    <Points value={d.points} size={16} className="text-sm" />
                  </span>
                </li>
              ))}
            </ul>
          ))}

        {tab === "poin" &&
          (ledger.loading ? (
            <LoadingBlock label="Memuat riwayat poin..." />
          ) : ledger.error ? (
            <ErrorState title="Riwayat poin belum bisa dimuat">Periksa koneksi internet, lalu buka ulang detail ini.</ErrorState>
          ) : ledger.data && ledger.data.length > 0 ? (
            <ul className="divide-y divide-edge/25">
              {ledger.data.map((entry) => (
                <LedgerRow key={entry.id} entry={entry} />
              ))}
            </ul>
          ) : (
            <EmptyState title="Riwayat masih kosong">Setoran, penukaran, dan koreksi poin akan tercatat di sini.</EmptyState>
          ))}

        {tab === "koreksi" && <AdjustForm user={user} onSaved={() => setTab("poin")} />}
      </div>
    </div>
  );
}

function AdjustForm({ user, onSaved }: { user: WithId<UserDoc>; onSaved: () => void }) {
  const { user: admin } = useAuth();
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const amount = Number(delta);
  const preview = delta.trim() && Number.isInteger(amount) ? user.points + amount : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!admin) return;
    setError(null);
    setBusy(true);
    try {
      await adjustPoints(user.id, amount, note, admin.uid);
      toast.ok(`Saldo ${user.name} dikoreksi ${amount > 0 ? "+" : ""}${amount} poin.`);
      onSaved();
    } catch (err) {
      setError(err instanceof ActionError ? err.message : "Koreksi belum tersimpan. Coba lagi sebentar lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <p className="text-sm text-ink-soft">
        Untuk kendala teknis, misalnya sensor gagal mencatat. Hanya saldo yang berubah, dan alasannya terlihat di riwayat
        pengguna.
      </p>
      <Field
        label="Jumlah poin"
        type="number"
        step={1}
        value={delta}
        onChange={(e) => setDelta(e.target.value)}
        placeholder="Contoh: 20 atau -20"
        hint={preview === null ? `Saldo sekarang ${formatNumber(user.points)}.` : `Saldo menjadi ${formatNumber(preview)}.`}
      />
      <Field
        label="Alasan"
        value={note}
        maxLength={200}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Contoh: sensor tidak mencatat 2 botol"
      />
      {error && (
        <p role="alert" className="rounded-[10px] border-2 border-danger bg-danger-soft px-3.5 py-2.5 text-sm font-bold">
          {error}
        </p>
      )}
      <Button type="submit" loading={busy}>
        Simpan koreksi
      </Button>
    </form>
  );
}
