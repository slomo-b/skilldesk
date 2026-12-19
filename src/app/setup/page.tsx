import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock3, Database, KeyRound, Sparkles, Terminal } from "lucide-react";

import { SetupForm } from "./setup-form";
import { SiteHeader } from "@/components/site-chrome";
import { formatDateTime } from "@/lib/format";
import { getSetupState } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const metadata = { title: "First-run setup" };

export default async function SetupPage() {
  const setup = await getSetupState();
  if (setup.hasUsers) redirect("/login");

  if (!setup.open) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper px-6 py-16">
        <div className="card w-full max-w-lg p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-soft text-amber-ink">
            <Clock3 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-[-0.03em]">Setup window closed</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {setup.modeEnabled
              ? "The first-run window has expired. For security, the first admin can no longer be created from the browser."
              : "Setup mode is disabled via SETUP_MODE=false."}
          </p>
          <div className="code-block mt-6 text-left">
            {"docker exec -it <container> npm run user:create -- \\\n  --email you@example.com --password '<strong-password>' --name 'Your Name'"}
          </div>
          <Link href="/login" className="btn btn-secondary mt-6">
            Go to sign in
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="mx-auto grid w-full max-w-[1240px] items-start gap-10 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[1fr_1fr]">
        <div>
          <span className="badge badge-brand">First-run setup</span>
          <h1 className="mt-5 text-balance text-4xl font-bold leading-[1.05] tracking-[-0.04em] text-ink sm:text-5xl">
            Welcome to SkillDesk.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            In three steps your skill routing API is ready: create the admin, load the catalog of reviewed GitHub skills and train the
            decision model.
          </p>
          <ol className="mt-8 space-y-4">
            {[
              { icon: KeyRound, title: "Admin account", text: "This account owns the platform workspace and manages catalog, API keys, model training and feedback." },
              { icon: Database, title: "Load the library", text: "The bundled catalog covers 15 task types and 14 fields across reviewed GitHub sources. More skills can be imported via UI or API." },
              { icon: Terminal, title: "Connect agents", text: "Create an API key, call POST /api/v1/route or skilldesk route \"…\" and receive the skill with a usage contract." },
            ].map((item, index) => (
              <li key={item.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-brand-600">
                  <item.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">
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
              <span className="h-1.5 w-1.5 rounded-full bg-mint-500" /> Window open until {formatDateTime(setup.expiresAt)}
            </span>
            <h2 className="text-2xl font-bold tracking-[-0.03em]">Create the first admin</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              You are redirected to the console after creation. Self-serve signup is available to other users once setup is complete.
            </p>
          </div>
          <SetupForm />
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" />
            Store the password in a password manager. The setup window closes permanently once any user exists.
          </p>
        </div>
      </div>
    </div>
  );
}
