import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { safeReturnPath } from "@/lib/returnPath";

export const metadata: Metadata = { title: "Sign in to Asset Lens" };

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;
  return <LoginForm returnPath={safeReturnPath(typeof next === "string" ? next : null)} />;
}
