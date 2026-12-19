"use client";

import { useActionState } from "react";
import { ArrowRight, LoaderCircle, UserPlus } from "lucide-react";

import { signupAction, type AuthFormState } from "@/app/auth-actions";

const initialState: AuthFormState = {};

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, initialState);
  return (
    <form action={action} className="space-y-4">
      {state.error && (
        <div className="rounded-xl border border-[#f0cdd2] bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-ink">
          {state.error}
        </div>
      )}
      <div>
        <label htmlFor="name" className="label">
          Your name
        </label>
        <input id="name" name="name" type="text" autoComplete="name" required minLength={2} className="input" placeholder="Alex Morgan" />
      </div>
      <div>
        <label htmlFor="email" className="label">
          Work email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" placeholder="you@company.com" />
      </div>
      <div>
        <label htmlFor="workspace" className="label">
          Workspace name
        </label>
        <input id="workspace" name="workspace" type="text" maxLength={80} className="input" placeholder="Acme agent team" />
      </div>
      <div>
        <label htmlFor="password" className="label">
          Password (min. 10 characters)
        </label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className="input" placeholder="••••••••••••" />
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
        {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <UserPlus className="h-4 w-4" />}
        {pending ? "Creating workspace…" : "Create free workspace"}
        {!pending && <ArrowRight className="h-4 w-4" />}
      </button>
      <p className="text-center text-[0.7rem] leading-relaxed text-muted">
        Free plan includes 1,000 routes per month, 3 API keys and the full library. No credit card required.
      </p>
    </form>
  );
}
