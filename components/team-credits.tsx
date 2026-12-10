"use client";

import Image, { type StaticImageData } from "next/image";
import { motion } from "framer-motion";
import farantPhoto from "@/public/images/team/farant.jpg";
import jabbarPhoto from "@/public/images/team/jabbar.jpg";
import juliusPhoto from "@/public/images/team/julius.jpg";
import ragilPhoto from "@/public/images/team/ragil.jpg";
import ranaPhoto from "@/public/images/team/rana.jpg";
import vionaPhoto from "@/public/images/team/viona.jpg";
import { Chip } from "./ui";

type TeamMember = {
  name: string;
  prodi: string;
  photo: StaticImageData;
};

const TEAM_MEMBERS: TeamMember[] = [
  {
    name: "Julius",
    prodi: "Informatika",
    photo: juliusPhoto,
  },
  {
    name: "Farant Marchelino",
    prodi: "Sistem Informasi",
    photo: farantPhoto,
  },
  {
    name: "Viona Bong",
    prodi: "Desain Produk",
    photo: vionaPhoto,
  },
  {
    name: "Rana Jasmin Putri Darmawan",
    prodi: "Desain Komunikasi Visual",
    photo: ranaPhoto,
  },
  {
    name: "Ragil Habibi",
    prodi: "Teknik Sipil",
    photo: ragilPhoto,
  },
  {
    name: "Muhammad Jabbar Akbar Putra Rahman",
    prodi: "Arsitektur",
    photo: jabbarPhoto,
  },
];

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function TeamCredits() {
  return (
    <section aria-labelledby="judul-credit" className="px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Chip tone="denim">Credit Tim</Chip>
            <h1 id="judul-credit" className="mt-2.5 text-4xl sm:text-5xl">
              Enam prodi di balik Twist &amp; Tally
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft sm:text-base">
              Kolaborasi mahasiswa lintas program studi dalam merancang perangkat keras, aplikasi web, identitas visual,
              hingga konstruksi tempat sampah pintar.
            </p>
          </div>
          <p className="shrink-0 font-mono text-xs font-bold tracking-wider text-ink-soft uppercase">
            6 Anggota · 6 Prodi
          </p>
        </div>

        <ol className="mt-6 grid grid-cols-1 gap-4 min-[520px]:grid-cols-2 sm:mt-8 lg:grid-cols-3">
          {TEAM_MEMBERS.map((member, index) => {
            const number = String(index + 1).padStart(2, "0");
            return (
              <motion.li
                key={member.prodi}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35, delay: Math.min(index, 5) * 0.05, ease: SMOOTH_EASE }}
                className="min-w-0"
              >
                <article className="patch flex h-full flex-col gap-3.5 p-4 sm:p-5">
                  {/* Bingkai foto bergaya polaroid kain dengan jahitan tepi */}
                  <div className="relative rounded-[14px] border-2 border-edge/45 bg-paper-deep p-2.5 shadow-[inset_0_2px_6px_rgb(29_33_88/0.08)]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2 left-1/2 h-3.5 w-14 -translate-x-1/2 rounded-[4px] border border-ink/25 bg-thread/85"
                    />
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[9px] border border-edge/40 bg-card">
                      <Image
                        src={member.photo}
                        alt={`Foto ${member.name}, anggota tim Twist & Tally dari prodi ${member.prodi}`}
                        width={400}
                        height={500}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 px-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="min-w-0 break-words text-2xl leading-[1.06] text-ink">{member.name}</h2>
                      <span className="shrink-0 pt-0.5 font-mono text-xs font-bold text-ink-soft">{number}</span>
                    </div>
                    <div className="pt-0.5">
                      <Chip tone="denim">{member.prodi}</Chip>
                    </div>
                  </div>
                </article>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
