"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { extractSampahId, extractTicketId } from "@/lib/format";
import { Mascot } from "./mascot";
import { QrScanner } from "./qr-scanner";
import { Button, Field, PageTitle } from "./ui";

export function ScanView({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const [manualCode, setManualCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function open(text: string): boolean {
    const sampahId = extractSampahId(text);
    if (sampahId) {
      const scanNonce = String(Date.now());
      try {
        sessionStorage.setItem(`scan-qr:${sampahId}`, scanNonce);
      } catch {
        // Abaikan jika sessionStorage tidak tersedia
      }
      if (navigator.vibrate) navigator.vibrate(40);
      router.push(`/hubung?sampah=${sampahId}&scan=${scanNonce}`);
      return true;
    }

    const ticketId = extractTicketId(text);
    if (ticketId) {
      if (navigator.vibrate) navigator.vibrate(40);
      router.push(`/hubung?tiket=${ticketId}`);
      return true;
    }

    setError("Kode tidak dikenali. Gunakan ID stasiun (contoh: SB-8GNL) atau pindai QR Twist & Tally.");
    return false;
  }

  function submitManual(event: FormEvent) {
    event.preventDefault();
    setError(null);
    open(manualCode);
  }

  return (
    <div className="mx-auto grid max-w-md gap-5">
      <div className="flex items-end justify-between gap-3">
        <PageTitle as={embedded ? "h2" : "h1"} title="Scan QR Stasiun Botol" className="mb-0">
          Arahkan kamera ke QR di layar stasiun untuk menghubungkan akunmu, lalu setor dan klaim poin botolnya.
        </PageTitle>
        <Mascot pose="peek" size={92} mobileSize={76} float={false} />
      </div>

      <QrScanner
        autoStart={!embedded}
        onText={(text) => {
          setError(null);
          open(text);
        }}
      />

      <form onSubmit={submitManual} noValidate className="patch grid gap-3 p-4">
        <Field
          label="Atau masukkan ID stasiun / kode tiket"
          placeholder="Contoh: SB-8GNL"
          value={manualCode}
          onChange={(e) => {
            setManualCode(e.target.value);
            if (error) setError(null);
          }}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          hint="Berguna jika kamera tidak tersedia atau izin kamera ditolak."
        />
        <Button type="submit" variant="thread" disabled={!manualCode.trim()}>
          Lanjutkan ke Stasiun
        </Button>
      </form>

      {error && (
        <p role="alert" className="rounded-[10px] border-2 border-danger bg-danger-soft px-3.5 py-2.5 text-sm font-bold">
          {error}
        </p>
      )}
    </div>
  );
}
