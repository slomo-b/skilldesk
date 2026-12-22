"use client";

import { useActionState } from "react";
import { ArrowRight, Github, LoaderCircle, LockKeyhole } from "lucide-react";

import { loginAction, type AuthFormState } from "@/app/auth-actions";

const initialState: AuthFormState = {};

export function LoginForm({ githubEnabled = false, initialError }: { githubEnabled?: boolean; initialError?: string }) {
  const [state, action, pending] = useActionState(loginAction, initialState);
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
            <Github className="h-4 w-4" /> Continue with GitHub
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
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" placeholder="you@example.com" />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input" placeholder="••••••••••••" />
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
          {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <LockKeyhole className="h-4 w-4" />}
          {pending ? "Signing in…" : "Sign in to console"}
          {!pending && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
