"use client";

import Image from "next/image";
import { useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import mascotCalm from "@/public/images/mascot-calm.png";
import mascotCheer from "@/public/images/mascot-cheer.png";
import mascotDancePoster from "@/public/images/mascot-dance-poster.png";
import mascotHero from "@/public/images/mascot-hero.png";
import mascotIdle from "@/public/images/mascot-idle.png";
import mascotPeek from "@/public/images/mascot-peek.png";
import mascotReady from "@/public/images/mascot-ready.png";
import mascotTwist from "@/public/images/mascot-twist.png";
import { Icon } from "./icons";
import { cn } from "./ui";

const poses = {
  idle: { src: mascotIdle, alt: "Maskot Twist & Tally berdiri ramah" },
  cheer: { src: mascotCheer, alt: "Maskot Twist & Tally gembira menyemangati" },
  calm: { src: mascotCalm, alt: "Maskot Twist & Tally tersenyum tenang" },
  peek: { src: mascotPeek, alt: "Maskot Twist & Tally mengintip penuh rasa ingin tahu" },
  twist: { src: mascotTwist, alt: "Maskot Twist & Tally meliuk ceria sambil melambai" },
  ready: { src: mascotReady, alt: "Maskot Twist & Tally berdiri sigap siap menerima botol" },
  hero: { src: mascotHero, alt: "Maskot Twist & Tally bertopi tutup botol merah" },
} as const;

export type MascotPose = keyof typeof poses;

export function Mascot({
  pose = "idle",
  size = 136,
  mobileSize,
  float = true,
  halo = false,
  className,
}: {
  pose?: MascotPose;
  size?: number;
  mobileSize?: number;
  float?: boolean;
  halo?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const asset = poses[pose];
  const mSize = mobileSize ?? Math.round(size * 0.78);

  return (
    <motion.div
      animate={!float || reduce ? undefined : { y: [0, -6, 0] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center select-none",
        halo && "rounded-[20px] border border-ink/15 bg-card/95 px-3.5 py-2.5 shadow-[0_8px_22px_rgb(29_33_88/0.22)] sm:rounded-[24px] sm:px-5 sm:py-3",
        className,
      )}
    >
      <Image
        src={asset.src}
        alt={asset.alt}
        style={
          {
            "--mascot-m": `${mSize}px`,
            "--mascot-d": `${size}px`,
          } as CSSProperties
        }
        className="h-[var(--mascot-m)] w-auto object-contain drop-shadow-[0_6px_12px_rgb(29_33_88/0.16)] sm:h-[var(--mascot-d)]"
      />
    </motion.div>
  );
}

/**
 * Maskot animasi video berputar ulang dengan kontrol jeda/putar (R-39)
 * dan fallback otomatis ke gambar statis saat `prefers-reduced-motion` aktif.
 */
export function MascotDance({
  size = 136,
  mobileSize,
  controls = true,
  className,
}: {
  size?: number;
  mobileSize?: number;
  controls?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const mSize = mobileSize ?? Math.round(size * 0.78);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
      setPaused(false);
    } else {
      video.pause();
      setPaused(true);
    }
  }

  if (reduce) {
    return <Mascot pose="twist" size={size} mobileSize={mobileSize} float={false} className={className} />;
  }

  return (
    <div className={cn("relative inline-flex shrink-0 items-end gap-1.5 select-none", className)}>
      <video
        ref={videoRef}
        width={360}
        height={824}
        autoPlay
        loop
        muted
        playsInline
        poster={mascotDancePoster.src}
        aria-label="Animasi maskot Twist & Tally menari"
        style={
          {
            "--mascot-m": `${mSize}px`,
            "--mascot-d": `${size}px`,
          } as CSSProperties
        }
        className="h-[var(--mascot-m)] w-auto rounded-[10px] object-contain drop-shadow-[0_6px_12px_rgb(29_33_88/0.16)] sm:h-[var(--mascot-d)]"
      >
        <source src="/videos/mascot-dance.webm" type="video/webm" />
        <source src="/videos/mascot-dance.mp4" type="video/mp4" />
      </video>
      {controls && (
        <button
          type="button"
          onClick={togglePlay}
          aria-pressed={paused}
          aria-label={paused ? "Putar animasi maskot" : "Jeda animasi maskot"}
          className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-edge bg-card/90 text-ink shadow-[0_2px_0_var(--edge)] transition hover:border-ink hover:bg-paper-deep"
        >
          <Icon name={paused ? "play" : "pause"} size={16} />
        </button>
      )}
    </div>
  );
}
