"use client";

import Image, { type StaticImageData } from "next/image";
import { motion } from "framer-motion";
import farantPhoto from "@/public/images/team/farant.png";
import juliusPhoto from "@/public/images/team/julius.jpg";
import { Icon } from "./icons";
import { Chip } from "./ui";

type TeamMember = {
  name: string;
  prodi: string;
  initials: string;
  photo: StaticImageData | null;
};

const TEAM_MEMBERS: TeamMember[] = [
  {
    name: "Julius",
    prodi: "Informatika",
    initials: "J",
    photo: juliusPhoto,
  },
  {
    name: "Farant Marchelino",
    prodi: "Sistem Informasi",
    initials: "FM",
    photo: farantPhoto,
  },
  {
    name: "Viona Bong",
    prodi: "Desain Produk",
    initials: "VB",
    photo: null,
  },
  {
    name: "Rana Jasmin Putri Darmawan",
    prodi: "Desain Komunikasi Visual",
    initials: "RJ",
    photo: null,
  },
  {
    name: "Ragil Habibi",
    prodi: "Teknik Sipil",
    initials: "RH",
    photo: null,
  },
  {
    name: "Muhammad Jabbar Akbar Putra Rahman",
    prodi: "Arsitektur",
    initials: "MJ",
    photo: null,
  },
];

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function TeamCredits() {
  return (
    <section
      id="credit"
      aria-labelledby="judul-credit"
      className="scroll-mt-16 border-t border-edge/30 bg-paper-deep/45 px-4 py-10 sm:px-6 sm:py-14"
    >
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Chip tone="denim">Credit Tim</Chip>
            <h2 id="judul-credit" className="mt-2.5 text-3xl sm:text-4xl">
              Enam prodi di balik Twist &amp; Tally
            </h2>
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
                      {member.photo ? (
                        <Image
                          src={member.photo}
                          alt={`Foto ${member.name}, anggota tim Twist & Tally dari prodi ${member.prodi}`}
                          width={400}
                          height={500}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-between border border-dashed border-stitch/70 bg-paper-deep/65 p-4 text-center">
                          <span className="self-end font-mono text-xs font-bold text-ink-soft">{number}</span>
                          <div className="grid justify-items-center gap-2">
                            <span className="grid size-20 place-items-center rounded-full border-2 border-dashed border-edge/60 bg-card text-ink">
                              <Icon name="user" size={38} />
                            </span>
                            <span className="font-display text-2xl font-black tracking-wide text-ink">
                              {member.initials}
                            </span>
                          </div>
                          <span className="rounded-[6px] border border-edge/40 bg-card px-2.5 py-1 text-xs font-bold text-ink-soft">
                            Placeholder foto
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 px-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="min-w-0 break-words text-2xl leading-[1.06] text-ink">{member.name}</h3>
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
