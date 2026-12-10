"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/format";
import { dayBuckets, niceMax, sumInto, weekBuckets, type Bucket } from "@/lib/trend";
import type { Deposit, Redemption } from "@/lib/types";
import { Tabs, cn } from "./ui";

type Range = "harian" | "mingguan";

export function AdminTrend({
  deposits,
  redemptions,
  now,
  note,
}: {
  deposits: Deposit[];
  redemptions: Redemption[];
  now: number;
  note?: string;
}) {
  const [range, setRange] = useState<Range>("harian");
  const buckets = range === "harian" ? dayBuckets(now, 7) : weekBuckets(now, 8);
  const bottles = sumInto(
    buckets,
    deposits.flatMap((d) => (d.createdAt ? [{ at: d.createdAt.toMillis(), value: d.bottleCount }] : [])),
  );
  const vouchers = sumInto(
    buckets,
    redemptions.flatMap((r) => (r.createdAt && r.status !== "dibatalkan" ? [{ at: r.createdAt.toMillis(), value: 1 }] : [])),
  );

  return (
    <section aria-labelledby="tren" className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="tren" className="text-3xl">
          Tren setoran dan penukaran
        </h2>
        <div className="w-full sm:w-64">
          <Tabs
            label="Rentang grafik"
            value={range}
            onChange={setRange}
            tabs={[
              { id: "harian", label: "7 hari" },
              { id: "mingguan", label: "8 minggu" },
            ]}
          />
        </div>
      </div>

      <div role="tabpanel" id={`panel-${range}`} aria-labelledby={`tab-${range}`} className="grid gap-3">
        <div className="grid gap-3 xl:grid-cols-2">
          <Columns key={`botol-${range}`} title="Botol disetor" unit="botol" buckets={buckets} values={bottles} />
          <Columns key={`tukar-${range}`} title="Penukaran hadiah" unit="penukaran" buckets={buckets} values={vouchers} />
        </div>

        <details className="text-sm">
          <summary className="min-h-11 py-2.5 font-bold text-denim underline">Lihat angkanya sebagai tabel</summary>
          <table className="patch w-full text-left">
            <thead>
              <tr>
                <th scope="col" className="px-4 py-2">Periode</th>
                <th scope="col" className="px-4 py-2 text-right">Botol</th>
                <th scope="col" className="px-4 py-2 text-right">Penukaran</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((b, i) => (
                <tr key={b.start} className="border-t border-edge/25">
                  <th scope="row" className="px-4 py-2 font-normal">{b.label}</th>
                  <td className="px-4 py-2 text-right tabular-nums">{formatNumber(bottles[i])}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{formatNumber(vouchers[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        {note && <p className="text-sm text-ink-soft">{note}</p>}
      </div>
    </section>
  );
}

/** Grafik kolom satu seri. Judulnya sudah menyebut isinya, jadi tidak perlu legenda. */
function Columns({ title, unit, buckets, values }: { title: string; unit: string; buckets: Bucket[]; values: number[] }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...values);
  const max = niceMax(highest);
  const peak = highest > 0 ? values.lastIndexOf(highest) : -1;
  const total = values.reduce((sum, v) => sum + v, 0);
  const ticks = [max, max / 2, 0];

  return (
    <figure className="patch grid content-start gap-2 p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-bold">{title}</span>
        <span className="text-sm text-ink-soft">
          {formatNumber(total)} {unit} dalam rentang ini
        </span>
      </figcaption>

      <div className="relative z-10 grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2 pt-5">
        <div aria-hidden="true" className="relative h-32 text-[11px] tabular-nums text-ink-soft">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2 leading-none" style={{ top: `${100 - (t / max) * 100}%` }}>
              {t}
            </span>
          ))}
        </div>

        <div className="relative h-32">
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-edge/25"
              style={{ top: `${100 - (t / max) * 100}%` }}
            />
          ))}
          <div className="absolute inset-0 flex gap-0.5">
            {buckets.map((b, i) => {
              const height = (values[i] / max) * 100;
              return (
                <button
                  key={b.start}
                  type="button"
                  aria-label={`${b.label}: ${values[i]} ${unit}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="relative flex h-full min-w-0 flex-1 !cursor-default items-end justify-center"
                >
                  <span
                    aria-hidden="true"
                    className={cn("w-full max-w-6 rounded-t-[4px] bg-denim", active === i && "brightness-125")}
                    style={{ height: `${height}%` }}
                  />
                  {active === null && i === peak && (
                    <span aria-hidden="true" className="absolute text-[11px] font-bold" style={{ bottom: `calc(${height}% + 1px)` }}>
                      {values[i]}
                    </span>
                  )}
                  {active === i && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute z-20 whitespace-nowrap rounded-[8px] bg-ink px-2 py-1 text-xs font-bold text-paper",
                        i < 2 ? "left-0" : i >= buckets.length - 2 ? "right-0" : "left-1/2 -translate-x-1/2",
                      )}
                      style={{ bottom: `calc(${height}% + 4px)` }}
                    >
                      {b.label}: {values[i]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <span />
        <div aria-hidden="true" className="mt-1 flex gap-0.5 text-center text-[11px] tabular-nums text-ink-soft">
          {buckets.map((b, i) => (
            // Delapan label tidak muat berjajar di ponsel, jadi tampil selang-seling dan berakhir di yang terbaru.
            <span key={b.start} className={cn("min-w-0 flex-1", buckets.length > 7 && i % 2 === 0 && "invisible sm:visible")}>
              {b.tick}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
