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
        <div className="rounded-xl border border-rose-200 bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-ink">
          {state.error}
        </div>
      )}
      <div>
        <label htmlFor="name" className="label">
          Name
        </label>
        <input id="name" name="name" type="text" autoComplete="name" required minLength={2} className="input" placeholder="Dein Name" />
      </div>
      <div>
        <label htmlFor="email" className="label">
          E-Mail
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" placeholder="du@example.ch" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="password" className="label">
            Passwort (min. 10 Zeichen)
          </label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className="input" />
        </div>
        <div>
          <label htmlFor="confirm" className="label">
            Passwort wiederholen
          </label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={10} className="input" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
        {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <Sparkles className="h-4 w-4" />}
        {pending ? "Einrichtung läuft …" : "Admin-Konto erstellen"}
        {!pending && <ArrowRight className="h-4 w-4" />}
      </button>
    </form>
  );
}
