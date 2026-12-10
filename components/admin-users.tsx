"use client";

import { useMemo, useState } from "react";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useCollection } from "@/lib/hooks";
import type { UserDoc } from "@/lib/types";
import { AdminUserSheet } from "./admin-user-sheet";
import { Button, Chip, EmptyState, ErrorState, Field, LoadingBlock, PageTitle, Points } from "./ui";

const PAGE_SIZE = 10;

export function AdminUsers() {
  const users = useCollection<UserDoc>({ path: "users", orderBy: ["lifetimePoints", "desc"], limit: 500 });
  const admins = useCollection<Record<string, unknown>>({ path: "admins" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const adminIds = useMemo(() => new Set((admins.data ?? []).map((a) => a.id)), [admins.data]);
  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (users.data ?? []).filter((u) => !term || u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term));
  }, [users.data, search]);

  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <div>
      <PageTitle title="Pengguna">Diurutkan dari poin sepanjang masa terbanyak.</PageTitle>
      <div className="mb-4">
        <Field
          label="Cari nama atau email"
          type="search"
          placeholder="Ketik nama atau email"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          autoComplete="off"
        />
      </div>

      {users.loading ? (
        <LoadingBlock label="Memuat pengguna..." />
      ) : users.error ? (
        <ErrorState title="Pengguna belum bisa dimuat">Periksa koneksi internet, lalu muat ulang halaman.</ErrorState>
      ) : list.length === 0 ? (
        <EmptyState title={search ? "Tidak ada yang cocok" : "Belum ada pengguna"}>
          {search ? "Periksa ejaan nama atau email." : "Pengguna muncul di sini setelah mereka membuat akun."}
        </EmptyState>
      ) : (
        <>
          <ul className="patch divide-y divide-edge/25 px-4">
            {visible.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <span className="min-w-0 flex-1 basis-56">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-bold">{u.name}</span>
                    {!admins.loading && (
                      <Chip tone={adminIds.has(u.id) ? "thread" : "plain"}>{adminIds.has(u.id) ? "Admin" : "Pengguna"}</Chip>
                    )}
                  </span>
                  <span className="block truncate text-sm text-ink-soft">
                    {u.email} · bergabung {formatDateTime(u.createdAt)}
                  </span>
                </span>
                <div className="flex flex-1 flex-wrap items-center justify-end gap-x-3 gap-y-2 text-sm sm:flex-none sm:gap-x-6">
                  {/* Saldo dan poin sepanjang masa mudah tertukar, jadi keduanya selalu berlabel. */}
                  <dl className="grid flex-1 grid-cols-[auto_auto_auto] justify-between gap-x-3 sm:grid-cols-[4rem_5rem_7.5rem]">
                    <div>
                      <dt className="text-xs text-ink-soft">Botol</dt>
                      <dd className="font-bold tabular-nums">{formatNumber(u.totalBottles)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-soft">Saldo</dt>
                      <dd className="tabular-nums">
                        <Points value={u.points} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs whitespace-nowrap text-ink-soft">Sepanjang masa</dt>
                      <dd className="tabular-nums">
                        <Points value={u.lifetimePoints} />
                      </dd>
                    </div>
                  </dl>
                  <Button size="sm" variant="ghost" onClick={() => setOpenId(u.id)}>
                    Detail<span className="sr-only"> {u.name}</span>
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {pageCount > 1 && (
            <nav aria-label="Halaman daftar pengguna" className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <Button size="sm" variant="ghost" disabled={current === 1} onClick={() => setPage(current - 1)}>
                Sebelumnya
              </Button>
              <p className="order-first w-full text-center text-sm font-bold text-ink-soft sm:order-none sm:w-auto" role="status">
                Halaman {current} dari {pageCount} · {formatNumber(list.length)} pengguna
              </p>
              <Button size="sm" variant="ghost" disabled={current === pageCount} onClick={() => setPage(current + 1)}>
                Berikutnya
              </Button>
            </nav>
          )}
        </>
      )}

      <AdminUserSheet
        user={(users.data ?? []).find((u) => u.id === openId) ?? null}
        isAdmin={openId !== null && adminIds.has(openId)}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
