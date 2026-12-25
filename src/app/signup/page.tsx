import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";

import { SignupForm } from "./signup-form";
import { SiteHeader } from "@/components/site-chrome";
import { getCurrentUser } from "@/lib/auth";
import { isGithubOAuthEnabled } from "@/lib/github-oauth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start free" };

const SIGNUP_ERRORS: Record<string, string> = {
  github_not_configured: "GitHub sign-up is not configured on this deployment yet. Use email and password instead.",
  github_denied: "GitHub sign-up was cancelled.",
  github_state: "Your GitHub sign-up expired. Please try again.",
  github_email_conflict: "This email is already linked to a different GitHub account.",
  signup_disabled: "Self-serve signup is currently disabled. Please contact us for access.",
  signup_rate_limited: "Too many new accounts from this network. Please try again later.",
  github_failed: "GitHub sign-up failed. Please try again.",
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect("/console");
  const signupEnabled = process.env.SIGNUP_ENABLED !== "false";
  const params = await searchParams;
  const initialError = params.error ? (SIGNUP_ERRORS[params.error] ?? "Sign-up failed. Please try again.") : undefined;
  const githubEnabled = isGithubOAuthEnabled();

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-[1240px] items-start gap-12 px-5 py-12 sm:px-8 sm:py-20 lg:grid-cols-[1fr_440px] lg:gap-20">
        <div className="hidden lg:block">
          <p className="text-sm font-medium text-brand-600">Free account</p>
          <h1 className="mt-4 max-w-xl text-balance text-5xl font-bold leading-[1.02] tracking-[-0.04em] text-ink">
            Give your agents the right skill from the first call.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            One routing endpoint, 900+ reviewed skills classified by task type, and a feedback loop that turns every finished task into
            training data.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-ink/80">
            {[
              "One-click GitHub signup or email — no workspace setup",
              "1,000 skill routes per month",
              "3 workspace API keys",
              "Full library with task-type and field filters",
              "Structured outcome feedback and intel dashboard",
              "Playground, routing history and model status",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-brand-600" /> {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="card mx-auto w-full max-w-md p-7 sm:p-9">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Get started</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-[-0.03em] text-ink">Create your free account</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Sign up with GitHub in one click or use email. A workspace is created automatically and you get an API key in the
              console right after signup.
            </p>
          </div>
          {signupEnabled ? (
            <SignupForm githubEnabled={githubEnabled && signupEnabled} initialError={initialError} />
          ) : (
            <div className="rounded-xl border border-[#ecd9b7] bg-amber-soft px-4 py-4 text-sm leading-relaxed text-amber-ink">
              Self-serve signup is currently disabled. Write to{" "}
              <a href="mailto:contact@mo-freelancer.ch" className="font-semibold underline">
                contact@mo-freelancer.ch
              </a>{" "}
              and we will set up your workspace.
            </div>
          )}
          <p className="mt-6 border-t border-line pt-5 text-center text-xs leading-relaxed text-muted">
            Already have a workspace?{" "}
            <Link href="/login" className="font-semibold text-ink underline decoration-line-strong underline-offset-2 hover:text-brand-600">
              Sign in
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
