import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";

import { LoginForm } from "./login-form";
import { SiteHeader } from "@/components/site-chrome";
import { getSetupState } from "@/lib/setup";
import { getCurrentUser } from "@/lib/auth";
import { isGithubOAuthEnabled } from "@/lib/github-oauth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

const OAUTH_ERRORS: Record<string, string> = {
  github_not_configured: "GitHub sign-in is not configured on this deployment yet. Use email and password or contact the admin.",
  github_denied: "GitHub sign-in was cancelled.",
  github_state: "Your GitHub sign-in expired. Please try again.",
  github_token: "GitHub sign-in could not be completed. Please try again.",
  github_user: "Could not read your GitHub profile. Please try again.",
  github_email_conflict: "This email is already linked to a different GitHub account.",
  signup_disabled: "Self-serve signup is currently disabled. Sign in with an existing account or contact us.",
  signup_rate_limited: "Too many new accounts from this network. Please try again later.",
  github_failed: "GitHub sign-in failed. Please try again.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect("/console");
  const setup = await getSetupState();
  if (!setup.hasUsers && setup.open) redirect("/setup");
  const params = await searchParams;
  const initialError = params.error ? (OAUTH_ERRORS[params.error] ?? "Sign-in failed. Please try again.") : undefined;
  const githubEnabled = isGithubOAuthEnabled();

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-[1240px] items-start gap-12 px-5 py-12 sm:px-8 sm:py-20 lg:grid-cols-[1fr_420px] lg:gap-20">
        <div className="hidden lg:block">
          <p className="text-sm font-medium text-brand-600">Console access</p>
          <h1 className="mt-4 max-w-xl text-balance text-5xl font-bold leading-[1.02] tracking-[-0.04em] text-ink">
            Your skills, routes and outcomes in one place.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            Manage API keys, test routes in the playground, inspect outcome feedback and see how the decision model is improving.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-ink/80">
            {[
              "Workspace-scoped API keys with scopes and rate limits",
              "Route history with full usage contract and outcomes",
              "Feedback intelligence and quality priors per skill",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-brand-600" /> {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="card mx-auto w-full max-w-md p-7 sm:p-9">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Welcome back</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-[-0.03em] text-ink">Sign in to the console</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {!setup.hasUsers && !setup.modeEnabled
                ? "No account exists yet and setup mode is disabled. Create an admin from the CLI with npm run user:create."
                : "Use the account you created for this workspace."}
            </p>
          </div>
          <LoginForm githubEnabled={githubEnabled} initialError={initialError} />
          <p className="mt-6 border-t border-line pt-5 text-center text-xs leading-relaxed text-muted">
            No workspace yet?{" "}
            <Link href="/signup" className="font-semibold text-ink underline decoration-line-strong underline-offset-2 hover:text-brand-600">
              Start free
            </Link>{" "}
            ·{" "}
            <Link href="/" className="inline-flex items-center gap-1 hover:text-ink">
              <ArrowLeft className="h-3 w-3" /> Back to site
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
