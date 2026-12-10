import Image from "next/image";
import Link from "next/link";
import logoMark from "@/public/images/logo-mark.png";

/** `compact`: di bilah yang padat, tulisan disembunyikan pada layar sempit supaya tidak patah dua baris. */
export function Logo({ href = "/", inverted = false, compact = false }: { href?: string; inverted?: boolean; compact?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center gap-2.5 font-display text-[1.7rem] font-black leading-none max-[24rem]:text-[1.4rem] ${
        inverted ? "text-on-fill" : "text-ink"
      }`}
    >
      {/* Warna tetap, bukan bg-card: bagian atas logo navy dan hilang di atas kartu gelap. */}
      <span className="grid size-10 place-items-center rounded-[11px] bg-[#fbf8f1] p-1 shadow-[0_2px_0_rgb(29_33_88/0.14)]">
        <Image src={logoMark} alt="" width={32} height={42} className="h-8 w-auto object-contain" priority />
      </span>
      <span className={compact ? "whitespace-nowrap max-[27rem]:sr-only md:max-lg:sr-only" : undefined}>Twist &amp; Tally</span>
    </Link>
  );
}
