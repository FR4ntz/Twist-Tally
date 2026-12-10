export type Bucket = {
  start: number;
  end: number;
  /** Label pendek di bawah kolom, contoh 8/12. */
  tick: string;
  /** Label lengkap untuk tooltip dan tabel. */
  label: string;
};

const dayLabel = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short" });
const dateLabel = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });

function bucket(first: Date, days: number): Bucket {
  const next = new Date(first.getFullYear(), first.getMonth(), first.getDate() + days);
  const last = new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1);
  return {
    start: first.getTime(),
    end: next.getTime(),
    tick: `${first.getDate()}/${first.getMonth() + 1}`,
    label: days === 1 ? dayLabel.format(first) : `${dateLabel.format(first)} - ${dateLabel.format(last)}`,
  };
}

/** `count` hari kalender terakhir, termasuk hari ini, urut dari yang terlama. */
export function dayBuckets(now: number, count: number): Bucket[] {
  const today = new Date(now);
  return Array.from({ length: count }, (_, i) =>
    bucket(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i)), 1),
  );
}

/** `count` minggu terakhir (Senin sampai Minggu), termasuk minggu berjalan. */
export function weekBuckets(now: number, count: number): Bucket[] {
  const today = new Date(now);
  const monday = today.getDate() - ((today.getDay() + 6) % 7);
  return Array.from({ length: count }, (_, i) =>
    bucket(new Date(today.getFullYear(), today.getMonth(), monday - (count - 1 - i) * 7), 7),
  );
}

export function sumInto(buckets: Bucket[], items: { at: number; value: number }[]): number[] {
  return buckets.map((b) => items.reduce((sum, item) => (item.at >= b.start && item.at < b.end ? sum + item.value : sum), 0));
}

/** Batas atas sumbu yang bulat dan titik tengahnya tetap bilangan bulat. */
export function niceMax(value: number): number {
  for (let scale = 1; ; scale *= 10) {
    for (const step of [4, 10, 20]) {
      if (value <= step * scale) return step * scale;
    }
  }
}
