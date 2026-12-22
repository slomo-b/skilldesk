"use client";

import { useActionState } from "react";
import { ArrowRight, Github, LoaderCircle, UserPlus } from "lucide-react";

import { signupAction, type AuthFormState } from "@/app/auth-actions";

const initialState: AuthFormState = {};

export function SignupForm({ githubEnabled = false, initialError }: { githubEnabled?: boolean; initialError?: string }) {
  const [state, action, pending] = useActionState(signupAction, initialState);
  const error = state.error ?? initialError;
  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-border bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-ink">
          {error}
        </div>
      )}
      {githubEnabled && (
        <>
          <a href="/api/auth/github" className="btn btn-secondary w-full py-3">
            <Github className="h-4 w-4" /> Sign up with GitHub
          </a>
          <div className="relative flex items-center justify-center py-1">
            <span className="absolute inset-x-0 h-px bg-line" aria-hidden />
            <span className="relative bg-white px-3 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted">
              or continue with email
            </span>
          </div>
        </>
      )}
      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="name" className="label">
            Name <span className="font-medium text-muted">(optional)</span>
          </label>
          <input id="name" name="name" type="text" autoComplete="name" maxLength={80} className="input" placeholder="Alex Morgan" />
        </div>
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" placeholder="you@example.com" />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password (min. 10 characters)
          </label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className="input" placeholder="••••••••••••" />
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
          {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <UserPlus className="h-4 w-4" />}
          {pending ? "Creating account…" : "Create free account"}
          {!pending && <ArrowRight className="h-4 w-4" />}
        </button>
        <p className="text-center text-[0.7rem] leading-relaxed text-muted">
          Free plan includes 1,000 routes per month, 3 API keys and the full library. No credit card required. A workspace is created
          automatically.
        </p>
      </form>
    </div>
  );
}
