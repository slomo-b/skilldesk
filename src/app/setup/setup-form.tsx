"use client";

import { useActionState } from "react";
import { ArrowRight, LoaderCircle, Sparkles } from "lucide-react";

import { setupAction, type AuthFormState } from "@/app/auth-actions";

const initialState: AuthFormState = {};

export function SetupForm() {
  const [state, action, pending] = useActionState(setupAction, initialState);
  return (
    <form action={action} className="space-y-4">
      {state.error && (
        <div className="rounded-xl border border-[#f0cdd2] bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-ink">
          {state.error}
        </div>
      )}
      <div>
        <label htmlFor="name" className="label">
          Name
        </label>
        <input id="name" name="name" type="text" autoComplete="name" required minLength={2} className="input" placeholder="Your name" />
      </div>
      <div>
        <label htmlFor="email" className="label">
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" placeholder="you@example.com" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="password" className="label">
            Password (min. 10 chars)
          </label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className="input" />
        </div>
        <div>
          <label htmlFor="confirm" className="label">
            Repeat password
          </label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={10} className="input" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
        {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <Sparkles className="h-4 w-4" />}
        {pending ? "Setting up…" : "Create admin account"}
        {!pending && <ArrowRight className="h-4 w-4" />}
      </button>
    </form>
  );
}
