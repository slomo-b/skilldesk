"use client";

import { useActionState } from "react";
import { ArrowRight, LoaderCircle, LockKeyhole } from "lucide-react";

import { loginAction, type AuthFormState } from "@/app/auth-actions";

const initialState: AuthFormState = {};

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initialState);
  return (
    <form action={action} className="space-y-4">
      {state.error && (
        <div className="rounded-xl border border-[#f0cdd2] bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-ink">
          {state.error}
        </div>
      )}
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
  );
}
