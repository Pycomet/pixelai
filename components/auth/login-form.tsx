"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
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
import { sendReset, signInWithGithub, signInWithGoogle, signInWithPassword } from "@/lib/firebase/auth-client";
import { credentialsSchema, type Credentials } from "@/lib/auth/schemas";
import { safeNextPath } from "@/lib/auth/safe-next";

type LoginValues = Credentials;

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const [socialPending, setSocialPending] = useState<"google" | "github" | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(credentialsSchema) });

  const onSubmit = async (values: LoginValues) => {
    try {
      await signInWithPassword(values.email, values.password);
      router.push(safeNextPath(next));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleSocial = async (provider: "google" | "github", handler: () => Promise<unknown>) => {
    try {
      setSocialPending(provider);
      await handler();
      router.push(safeNextPath(next));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSocialPending(null);
    }
  };

  const handleForgotPassword = async () => {
    const email = getValues("email");
    if (!email) {
      toast.error("Enter your email first");
      return;
    }
    try {
      await sendReset(email);
      toast.success("Password reset email sent");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Welcome back to PixelAI.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
            <button
              type="button"
              className="self-start text-sm text-muted-foreground underline"
              onClick={handleForgotPassword}
            >
              Forgot password?
            </button>
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or continue with
          <span className="h-px flex-1 bg-border" />
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={socialPending !== null || isSubmitting}
            onClick={() => handleSocial("google", signInWithGoogle)}
          >
            {socialPending === "google" ? "Signing in…" : "Continue with Google"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={socialPending !== null || isSubmitting}
            onClick={() => handleSocial("github", signInWithGithub)}
          >
            {socialPending === "github" ? "Signing in…" : "Continue with GitHub"}
          </Button>
        </div>
      </CardContent>
      <CardFooter className="justify-center border-t-0 bg-transparent p-0 pt-4">
        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-medium text-foreground underline">
            Sign up
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
