"use client";

import type { LoginRequest } from "@asset-lens/contracts";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { login } from "@/lib/api";
import { Notice } from "./Notice";

export function LoginForm({ returnPath }: { returnPath: string }) {
  const signIn = useMutation({
    mutationFn: (request: LoginRequest) => login(request),
    // A full page load is needed: Next.js may have kept the "please sign in" redirect from before.
    onSuccess: () => window.location.replace(returnPath),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    signIn.mutate({ email: String(form.get("email")), password: String(form.get("password")) });
  };

  return (
    <div className="mx-auto max-w-md py-14 sm:py-24">
      <h1 className="text-3xl font-semibold">Sign in</h1>
      <p className="mt-2 text-muted">Use the account your administrator gave you.</p>
      <form onSubmit={handleSubmit} className="mt-8 grid gap-5 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <label className="grid gap-1.5 text-[15px]">
          Email
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            autoFocus
            className="field"
          />
        </label>
        <label className="grid gap-1.5 text-[15px]">
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={200}
            className="field"
          />
        </label>
        {signIn.error && (
          <Notice tone="danger" title="You are not signed in">
            {signIn.error.message}
          </Notice>
        )}
        <button type="submit" className="button button-primary" disabled={signIn.isPending || signIn.isSuccess}>
          {signIn.isPending || signIn.isSuccess ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
