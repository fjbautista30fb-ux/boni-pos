"use client";

import { useEffect, useState } from "react";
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
};

async function loadActiveProfile(
  supabase: ReturnType<typeof createClient>,
  userId: string,
): Promise<{ profile: UserProfile | null; error: string | null }> {
  const { data, error } = await supabase
    .from("user")
    .select("role, is_active, name")
    .eq("uuid", userId)
    .single();

  if (error || !data) {
    return { profile: null, error: "Account profile not found." };
  }

  if (!data.is_active) {
    return { profile: null, error: "This account is inactive." };
  }

  return { profile: data as UserProfile, error: null };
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

      const { profile, error: profileError } = await loadActiveProfile(
        supabase,
        user.id,
      );

      if (cancelled) return;

      if (!profile) {
        await supabase.auth.signOut();
        setError(profileError);
        setCheckingSession(false);
        return;
      }

      const path = dashboardPathForRole(profile.role);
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

    const { profile, error: profileError } = await loadActiveProfile(
      supabase,
      authData.user.id,
    );

    if (!profile) {
      await supabase.auth.signOut();
      setError(profileError);
      setLoading(false);
      return;
    }

    const path = dashboardPathForRole(profile.role);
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
        <CardFooter className="pt-(--card-spacing)">
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
