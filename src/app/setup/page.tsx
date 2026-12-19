import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock3, Database, KeyRound, Sparkles, Terminal } from "lucide-react";

import { SetupForm } from "./setup-form";
import { Logo } from "@/components/logo";
import { formatDateTime } from "@/lib/format";
import { getSetupState } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ersteinrichtung" };

export default async function SetupPage() {
  const setup = await getSetupState();
  if (setup.hasUsers) redirect("/login");

  if (!setup.open) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper px-6 py-16">
        <div className="card w-full max-w-lg p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-soft text-amber-ink">
            <Clock3 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.03em]">Setup-Fenster geschlossen</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {setup.modeEnabled
              ? "Das Einrichtungsfenster ist abgelaufen. Aus Sicherheitsgründen kann der erste Admin nicht mehr über die Weboberfläche angelegt werden."
              : "Der Setup-Modus ist über SETUP_MODE=false deaktiviert."}
          </p>
          <div className="code-block mt-6 text-left">
            {"docker exec -it <container> npm run user:create -- \\\n  --email du@example.ch --password '<sicheres-passwort>' --name 'Dein Name'"}
          </div>
          <Link href="/login" className="btn btn-secondary mt-6">
            Zum Login
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-paper">
      <div className="pointer-events-none absolute inset-0">
        <div className="orb left-[-10rem] top-[-12rem] h-[28rem] w-[28rem] bg-brand-300/40" />
        <div className="orb bottom-[-12rem] right-[-8rem] h-[30rem] w-[30rem] bg-violet-300/35" />
      </div>
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Logo />
        <span className="badge badge-brand">Ersteinrichtung</span>
      </header>
      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-start gap-10 px-6 pb-20 pt-6 lg:grid-cols-[1fr_1fr]">
        <div>
          <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-5xl">
            Willkommen bei <span className="text-brand-600">SkillDesk</span>.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            In drei Schritten ist deine Skill-Routing-API bereit: Admin anlegen, Bibliothek mit über 900 kuratierten
            GitHub-Skills laden, Decision-Modell trainieren. Alles läuft lokal auf deiner VPS.
          </p>
          <ol className="mt-8 space-y-4">
            {[
              { icon: KeyRound, title: "Admin-Konto", text: "Dieses Konto verwaltet Skills, API-Keys und das Modell. Das Setup-Fenster ist einmalig und läuft nach dem ersten Aufruf ab." },
              { icon: Database, title: "Bibliothek aufbauen", text: "Der mitgelieferte Katalog umfasst 14 Domänen – von Web Development über Game Development bis Science & Research. Weitere Skills kommen per Import oder API dazu." },
              { icon: Terminal, title: "Agents anbinden", text: "API-Key erstellen, `POST /api/v1/route` oder `skilldesk route \"…\"` aufrufen und den perfekten Skill samt Anleitung erhalten." },
            ].map((item, index) => (
              <li key={item.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-brand-600 shadow-sm">
                  <item.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-ink">
                    {index + 1}. {item.title}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="card p-7 sm:p-9">
          <div className="mb-6">
            <span className="badge badge-mint mb-3">
              <span className="h-1.5 w-1.5 rounded-full bg-mint-500" /> Fenster geöffnet bis {formatDateTime(setup.expiresAt)}
            </span>
            <h2 className="text-2xl font-extrabold tracking-[-0.03em]">Ersten Admin erstellen</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Nach dem Anlegen wirst du direkt in die Konsole weitergeleitet. Weitere Benutzer können später per CLI erstellt werden.
            </p>
          </div>
          <SetupForm />
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" />
            Tipp: Bewahre das Passwort in einem Passwortmanager auf. Das Setup-Fenster schliesst dauerhaft, sobald ein Benutzer existiert.
          </p>
        </div>
      </div>
    </main>
  );
}
