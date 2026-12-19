import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck, Waypoints } from "lucide-react";

import { LoginForm } from "./login-form";
import { Logo } from "@/components/logo";
import { getSetupState } from "@/lib/setup";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Login" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/console");
  const setup = await getSetupState();
  if (!setup.hasUsers && setup.open) redirect("/setup");

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-paper">
      <div className="pointer-events-none absolute inset-0">
        <div className="orb left-[-8rem] top-[-10rem] h-[26rem] w-[26rem] bg-brand-300/40" />
        <div className="orb bottom-[-12rem] right-[-8rem] h-[30rem] w-[30rem] bg-violet-300/40" />
      </div>
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Logo />
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Zur Startseite
        </Link>
      </header>
      <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-6 pb-16 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="hidden lg:block">
          <span className="badge badge-brand mb-5">
            <Waypoints className="h-3.5 w-3.5" /> Konsolen-Zugang
          </span>
          <h1 className="max-w-xl text-balance text-5xl font-extrabold leading-[1.05] tracking-[-0.04em] text-ink">
            Deine Skill-Bibliothek. <span className="text-brand-600">Ein klarer Router.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            Verwalte hunderte Skills aus offiziellen und kuratierten GitHub-Quellen, trainiere das Decision-Modell und
            beobachte jede Routing-Entscheidung deiner Agenten.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-ink/80">
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-mint-600" /> API-Keys mit Scopes, Hashing und Rate-Limits
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-mint-600" /> Betrieb vollständig auf deiner motherhost-VPS
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-mint-600" /> Hybridsuche, Feedback-Loop und nächtliches Auto-Retraining
            </li>
          </ul>
        </div>
        <div className="card mx-auto w-full max-w-md p-7 sm:p-9">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Willkommen zurück</p>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-[-0.03em] text-ink">In der Konsole anmelden</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {!setup.hasUsers && !setup.modeEnabled
                ? "Es existiert noch kein Benutzerkonto und der Setup-Modus ist deaktiviert. Lege einen Admin per CLI an: npm run user:create."
                : "Melde dich mit deinem Admin-Konto an, um Skills, Modell und API-Keys zu verwalten."}
            </p>
          </div>
          <LoginForm />
          <p className="mt-6 border-t border-line pt-5 text-center text-xs leading-relaxed text-muted">
            Noch keine Installation? Die Einrichtung erfolgt beim ersten Start über <span className="code-inline">/setup</span>.
          </p>
        </div>
      </div>
    </main>
  );
}
