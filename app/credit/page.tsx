import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { TeamCredits } from "@/components/team-credits";
import { LinkButton } from "@/components/ui";

export const metadata: Metadata = { title: "Credit Tim | Twist & Tally" };

export default function CreditPage() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-edge/30 bg-paper/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-1.5 sm:px-6">
          <Logo href="/" />
          <LinkButton href="/" variant="ghost" size="sm">
            Kembali
          </LinkButton>
        </div>
      </header>
      <main>
        <TeamCredits />
      </main>
    </div>
  );
}
