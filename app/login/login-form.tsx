"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dashboardPathForRole } from "@/lib/auth/redirect";
import { createClient } from "@/utils/supabase/client";

type UserProfile = {
  role: string;
  is_active: boolean;
  name: string;
  status: string;
};

type ProfileResult =
  | { kind: "ok"; profile: UserProfile }
  | { kind: "awaiting-approval" }
  | { kind: "error"; error: string };

async function loadActiveProfile(
  supabase: ReturnType<typeof createClient>,
  userId: string,
): Promise<ProfileResult> {
  const { data, error } = await supabase
    .from("user")
    .select("role, is_active, name, status")
    .eq("uuid", userId)
    .single();

  if (error || !data) {
    return { kind: "error", error: "Account profile not found." };
  }

  if (data.status === "pending" || data.status === "rejected") {
    return { kind: "awaiting-approval" };
  }

  if (!data.is_active) {
    return { kind: "error", error: "This account is inactive." };
  }

  return { kind: "ok", profile: data as UserProfile };
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function redirectIfLoggedIn() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        if (!cancelled) setCheckingSession(false);
        return;
      }

      const result = await loadActiveProfile(supabase, user.id);

      if (cancelled) return;

      if (result.kind === "awaiting-approval") {
        router.replace("/pending");
        return;
      }

      if (result.kind === "error") {
        await supabase.auth.signOut();
        setError(result.error);
        setCheckingSession(false);
        return;
      }

      const path = dashboardPathForRole(result.profile.role);
      if (path) {
        router.replace(path);
        return;
      }

      await supabase.auth.signOut();
      setError("Unknown account role.");
      setCheckingSession(false);
    }

    void redirectIfLoggedIn();

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (authError || !authData.user) {
      setError(authError?.message ?? "Could not sign in.");
      setLoading(false);
      return;
    }

    const result = await loadActiveProfile(supabase, authData.user.id);

    if (result.kind === "awaiting-approval") {
      router.replace("/pending");
      return;
    }

    if (result.kind === "error") {
      await supabase.auth.signOut();
      setError(result.error);
      setLoading(false);
      return;
    }

    const path = dashboardPathForRole(result.profile.role);
    if (!path) {
      await supabase.auth.signOut();
      setError("Unknown account role.");
      setLoading(false);
      return;
    }

    router.replace(path);
  }

  if (checkingSession) {
    return (
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Checking your session…</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>
          Enter your email and password to continue
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="••••••••"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={loading}
            />
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </CardContent>
        <CardFooter className="flex-col gap-3 pt-(--card-spacing)">
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
          <p className="text-sm text-muted-foreground">
            New seller?{" "}
            <Link href="/signup" className="underline underline-offset-4">
              Request access
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
