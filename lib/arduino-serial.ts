"use client";

import { create } from "zustand";
import { MIN_BOTTLE_CM } from "./points";

type SerialReader = {
  read: () => Promise<{ value?: Uint8Array; done: boolean }>;
  cancel: () => Promise<void>;
  releaseLock: () => void;
};

type SerialReadable = {
  getReader: () => SerialReader;
};

type SerialPort = {
  readable?: SerialReadable;
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  setSignals?: (signals: { dataTerminalReady?: boolean; requestToSend?: boolean }) => Promise<void>;
};

type SerialNavigator = {
  requestPort: () => Promise<SerialPort>;
};

declare global {
  interface Navigator {
    serial?: SerialNavigator;
  }
}

export type SerialStatus = "unsupported" | "disconnected" | "connecting" | "connected" | "error";

type DetectionState = {
  sampleCount: number;
  bestHeight: number;
  emptyCount: number;
  locked: boolean;
  lastDistance: number | null;
  /** Tinggi sensor yang dipakai sketch (jarak + tinggi), untuk mengoreksi hasil akhir bila alas dikalibrasi. */
  firmwareBase: number | null;
};

function initialDetection(): DetectionState {
  return { sampleCount: 0, bestHeight: 0, emptyCount: 0, locked: false, lastDistance: null, firmwareBase: null };
}

/**
 * Pesan layar untuk baris status sketch ber-flap. Kesiapan sensor hanya diketahui dari baris ini:
 * botol yang ditaruh sebelum sketch siap tidak akan diukur.
 */
const FIRMWARE_STATUS: [RegExp, string][] = [
  [/^Tidak ada botol$/i, "Alas kosong. Taruh botol di atas alas."],
  [/^Konfirmasi deteksi/i, "Botol terbaca, sedang dipastikan. Jangan diangkat."],
  [/^Botol terdeteksi secara stabil/i, "Botol stabil, sedang diukur. Jangan diangkat."],
  [/^Konfirmasi area kosong/i, "Menunggu sensor siap..."],
  [/^Siap mendeteksi botol berikutnya/i, "Siap. Taruh botol berikutnya."],
  [/^Menunggu botol meninggalkan area/i, "Alas belum kosong. Angkat botol sampai muncul tulisan siap."],
  [/^(?:Pengukuran ulang gagal|Pembacaan tidak konsisten)/i, "Pengukuran gagal. Angkat botol, tunggu tulisan siap, lalu taruh lagi."],
];

let activePort: SerialPort | null = null;
let activeReader: SerialReader | null = null;
let running = false;
let intentionalDisconnect = false;
let autoCaptureHandler: ((heightCm: number) => void) | null = null;
let measuredHandler: ((heightCm: number) => void) | null = null;
let detectionState: DetectionState = initialDetection();

type ArduinoSerialStore = {
  status: SerialStatus;
  log: string;
  lastRawLine: string;
  liveHeightCm: number | null;
  liveDistanceCm: number | null;
  emptyDistanceCm: number | null;
  /** Sketch ber-flap: Arduino mengukur sendiri lalu menjatuhkan botol, jadi web tinggal mencatat. */
  autoMeasure: boolean;
  initSupport: () => void;
  setAutoCaptureHandler: (handler: ((heightCm: number) => void) | null) => void;
  /** Dipanggil sekali per botol dengan hasil akhir dari sketch ber-flap. */
  setMeasuredHandler: (handler: ((heightCm: number) => void) | null) => void;
  consumeCurrentBottle: (lockUntilEmpty?: boolean) => void;
  calibrateEmpty: () => void;
  clearCalibration: () => void;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

export const useArduinoSerial = create<ArduinoSerialStore>((set, get) => ({
  status: "disconnected",
  log: "Belum ada port USB yang terhubung.",
  lastRawLine: "",
  liveHeightCm: null,
  liveDistanceCm: null,
  emptyDistanceCm: null,
  autoMeasure: false,

  initSupport: () => {
    if (typeof navigator === "undefined") return;
    if (!navigator.serial && get().status !== "unsupported") {
      set({
        status: "unsupported",
        log: "Web Serial hanya tersedia di Chrome atau Edge, lewat localhost atau HTTPS.",
      });
    } else if (navigator.serial && get().status === "unsupported") {
      set({ status: "disconnected", log: "Belum ada port USB yang terhubung." });
    }
  },

  setAutoCaptureHandler: (handler) => {
    autoCaptureHandler = handler;
  },

  setMeasuredHandler: (handler) => {
    measuredHandler = handler;
  },

  calibrateEmpty: () => {
    const dist = get().liveDistanceCm;
    if (dist === null || !Number.isFinite(dist) || dist < 5) {
      set({ log: "Kalibrasi gagal: pastikan alas kosong dan jarak sensor terbaca terlebih dahulu." });
      return;
    }
    detectionState.locked = false;
    set({
      emptyDistanceCm: dist,
      liveHeightCm: null,
      log: `Alas kosong dikalibrasi pada jarak ${dist.toFixed(1)} cm. Sekarang taruh botol di atas alas.`,
    });
  },

  clearCalibration: () => {
    detectionState.locked = false;
    set({
      emptyDistanceCm: null,
      log: "Kalibrasi browser direset; mengikuti perhitungan tinggi dari sketch Arduino.",
    });
  },

  consumeCurrentBottle: (lockUntilEmpty = true) => {
    const hadBottle = get().liveHeightCm !== null;
    if (hadBottle && lockUntilEmpty) {
      detectionState.locked = true;
    } else {
      detectionState.locked = false;
    }
    detectionState.sampleCount = 0;
    detectionState.bestHeight = 0;
    detectionState.emptyCount = 0;
    set((s) => ({
      liveHeightCm: null,
      log:
        s.status === "connected"
          ? hadBottle
            ? "Ukuran diambil. Singkirkan botol lalu taruh botol baru di alas."
            : "Siap membaca botol berikutnya."
          : s.log,
    }));
  },

  connect: async () => {
    if (typeof navigator === "undefined" || !navigator.serial) {
      set({
        status: "unsupported",
        log: "Web Serial hanya tersedia di Chrome atau Edge, lewat localhost atau HTTPS.",
      });
      return;
    }

    if ((running && activePort) || get().status === "connecting") return;

    intentionalDisconnect = false;
    set({ status: "connecting", log: "Pilih port COM Arduino..." });

    let port: SerialPort | null = null;
    try {
      port = await navigator.serial.requestPort();
      await port.open({ baudRate: 9600 });
      try {
        await port.setSignals?.({ dataTerminalReady: true, requestToSend: false });
      } catch {
        // Sebagian adapter/port virtual tidak mendukung setSignals
      }
      if (!port.readable) {
        await port.close().catch(() => {});
        throw new Error("Port Arduino tidak menyediakan aliran data yang bisa dibaca.");
      }

      activePort = port;
      const reader = port.readable.getReader();
      activeReader = reader;
      running = true;
      detectionState = initialDetection();

      set({
        status: "connected",
        log: "Arduino terhubung. Menunggu data dari sensor...",
        lastRawLine: "",
        liveHeightCm: null,
        liveDistanceCm: null,
        autoMeasure: false,
      });

      const decoder = new TextDecoder();
      let buffer = "";

      const applyHeightSample = (rawHeight: number) => {
        const height = Math.round(rawHeight * 10) / 10;
        if (!Number.isFinite(height) || height < MIN_BOTTLE_CM) {
          detectionState.sampleCount = 0;
          detectionState.bestHeight = 0;
          detectionState.emptyCount += 1;
          if (get().autoMeasure) {
            detectionState.locked = false;
            set({ liveHeightCm: null });
            return;
          }
          let nextLog = get().log;
          if (detectionState.locked) {
            detectionState.locked = false;
            nextLog = "Alas kosong. Siap untuk botol berikutnya.";
          } else {
            nextLog = "Alas kosong. Taruh botol di atas alas lalu tekan Deteksi Ukuran Botol.";
          }
          set({ liveHeightCm: null, log: nextLog });
          return;
        }

        if (height > 60) {
          set({ log: `Pembacaan diabaikan (${height.toFixed(1)} cm di luar batas ${MIN_BOTTLE_CM} sampai 60 cm).` });
          return;
        }

        detectionState.emptyCount = 0;
        if (detectionState.locked) return;

        if (autoCaptureHandler && !get().autoMeasure) {
          detectionState.sampleCount += 1;
          detectionState.bestHeight = Math.max(detectionState.bestHeight, height);
          if (detectionState.sampleCount >= 2) {
            const finalHeight = detectionState.bestHeight;
            detectionState.locked = true;
            set({
              liveHeightCm: null,
              liveDistanceCm: null,
              log: `Botol otomatis ditambahkan: ${finalHeight.toFixed(1)} cm. Singkirkan botol untuk lanjut.`,
            });
            autoCaptureHandler(finalHeight);
            return;
          }
        }

        set(
          get().autoMeasure
            ? { liveHeightCm: height }
            : { liveHeightCm: height, log: `Botol di alas terbaca ${height.toFixed(1)} cm. Tekan Deteksi Ukuran Botol untuk mengambil ukuran.` },
        );
      };

      const applyFinalHeight = (sketchHeight: number) => {
        const empty = get().emptyDistanceCm;
        const offset = empty !== null && detectionState.firmwareBase !== null ? empty - detectionState.firmwareBase : 0;
        const height = Math.round((sketchHeight + offset) * 10) / 10;
        if (!Number.isFinite(height) || height > 60) return;
        if (height < MIN_BOTTLE_CM) {
          set({ log: `Terbaca ${height.toFixed(1)} cm, di bawah ${MIN_BOTTLE_CM} cm jadi tidak dihitung.` });
          return;
        }
        // Dikunci sampai alas kosong supaya botol yang tersangkut tidak tercatat dua kali.
        detectionState.locked = true;
        set({
          liveHeightCm: height,
          log: `Botol ${height.toFixed(1)} cm tercatat. Tunggu tulisan siap sebelum menaruh botol berikutnya.`,
        });
        (measuredHandler ?? autoCaptureHandler)?.(height);
      };

      while (running) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;

          set({ lastRawLine: line });

          if (/^(?:Smart Bin Started|Jarak Sensor\s*:)/i.test(line) && !get().autoMeasure) set({ autoMeasure: true });

          const status = FIRMWARE_STATUS.find(([pattern]) => pattern.test(line));
          if (status) {
            set({ log: status[1] });
            continue;
          }

          if (/^Pembacaan sensor gagal/i.test(line)) {
            set({ liveHeightCm: null, liveDistanceCm: null, log: "Sensor gagal membaca. Periksa posisi sensor dan kabelnya." });
            continue;
          }

          if (/Smart Bin Started/i.test(line)) {
            detectionState = initialDetection();
            set({
              liveHeightCm: null,
              liveDistanceCm: null,
              log: "Sensor dan flap aktif. Taruh botol di alas; botol diukur dan tercatat otomatis.",
            });
            continue;
          }

          if (/Ultrasonic Sensor Started/i.test(line)) {
            detectionState = initialDetection();
            set({
              autoMeasure: false,
              liveHeightCm: null,
              liveDistanceCm: null,
              log: "Sensor ultrasonik aktif. Taruh botol di alas, lalu tekan Deteksi Ukuran Botol.",
            });
            continue;
          }

          if (/FIRMWARE\s*:\s*TWIST-TALLY-V\d+/i.test(line)) {
            detectionState = initialDetection();
            set({ log: "Firmware Arduino terdeteksi. Menunggu pembacaan tinggi botol..." });
            continue;
          }

          if (/Objek tidak terdeteksi|PING timeout|jarak\s*[:=]\s*-1/i.test(line)) {
            detectionState.sampleCount = 0;
            detectionState.bestHeight = 0;
            detectionState.emptyCount += 1;
            const wasLocked = detectionState.locked;
            detectionState.locked = false;
            set({
              liveHeightCm: null,
              liveDistanceCm: null,
              log: wasLocked ? "Sensor siap menerima botol berikutnya." : "Objek tidak terdeteksi di alas.",
            });
            continue;
          }

          const finalMatch = line.match(/tinggi\s+botol\s+setelah\s+pengukuran\s*[:=]\s*(-?\d+(?:[.,]\d+)?)/i);
          if (finalMatch) {
            applyFinalHeight(Number(finalMatch[1].replace(",", ".")));
            continue;
          }

          const distanceMatch = line.match(/Jarak(?:\s+Sensor)?\s*[:=]\s*(-?\d+(?:[.,]\d+)?)\s*(?:cm)?/i);
          if (distanceMatch) {
            const distance = Number(distanceMatch[1].replace(",", "."));
            const validDist = Number.isFinite(distance) && distance >= 0.5 && distance <= 400;
            const roundedDist = validDist ? Math.round(distance * 10) / 10 : null;
            set({ liveDistanceCm: roundedDist });
            detectionState.lastDistance = validDist ? distance : null;

            const calEmpty = get().emptyDistanceCm;
            if (validDist && calEmpty !== null) {
              applyHeightSample(Math.max(0, calEmpty - distance));
            }
          }

          if (/^(?:BOTOL|LIVE)\s*:/i.test(line)) continue;

          const heightMatch =
            line.match(/tinggi\s+botol\s*[:=]\s*(-?\d+(?:[.,]\d+)?)\s*(?:cm)?/i) ??
            line.match(/(?:TINGGI|HEIGHT|KIRIM)\s*[:=]\s*(-?\d+(?:[.,]\d+)?)\s*(?:cm)?/i);

          if (heightMatch) {
            const parsedHeight = Number(heightMatch[1].replace(",", "."));
            if (detectionState.lastDistance !== null && parsedHeight > 0) {
              detectionState.firmwareBase = detectionState.lastDistance + parsedHeight;
            }
            if (get().emptyDistanceCm === null) applyHeightSample(parsedHeight);
          }
        }
      }

      if (!intentionalDisconnect) {
        running = false;
        try {
          activeReader?.releaseLock();
        } catch {
          // abaikan jika lock sudah dilepas
        }
        await activePort?.close().catch(() => {});
        activeReader = null;
        activePort = null;
        detectionState = initialDetection();
        set({
          status: "disconnected",
          liveHeightCm: null,
          liveDistanceCm: null,
          log: "Koneksi USB Arduino terputus.",
        });
      }
    } catch (error) {
      running = false;
      try {
        activeReader?.releaseLock();
      } catch {
        // abaikan jika lock sudah dilepas
      }
      try {
        await (activePort ?? port)?.close();
      } catch {
        // abaikan jika port belum terbuka atau sudah tertutup
      }
      activePort = null;
      activeReader = null;
      detectionState = initialDetection();

      if (intentionalDisconnect) return;

      const isUserCancel =
        error instanceof DOMException && (error.name === "NotFoundError" || error.name === "AbortError");

      if (isUserCancel) {
        set({
          status: "disconnected",
          liveHeightCm: null,
          liveDistanceCm: null,
          log: "Pemilihan port USB dibatalkan.",
        });
        return;
      }

      set({
        status: "error",
        liveHeightCm: null,
        liveDistanceCm: null,
        log: error instanceof Error ? error.message : "Koneksi USB Arduino gagal.",
      });
    }
  },

  disconnect: async () => {
    intentionalDisconnect = true;
    running = false;
    detectionState = initialDetection();
    try {
      await activeReader?.cancel();
      activeReader?.releaseLock();
      await activePort?.close();
      set({
        status: "disconnected",
        lastRawLine: "",
        liveHeightCm: null,
        liveDistanceCm: null,
        log: "Arduino diputus dari browser.",
      });
    } catch {
      set({
        status: "error",
        liveHeightCm: null,
        liveDistanceCm: null,
        log: "Port USB sudah ditutup atau tidak dapat dilepas.",
      });
    } finally {
      activeReader = null;
      activePort = null;
    }
  },
}));
