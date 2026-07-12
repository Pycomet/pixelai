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
import { registerWithPassword, signInWithGithub, signInWithGoogle } from "@/lib/firebase/auth-client";
import { registerSchema, type RegisterValues as RegisterValuesType } from "@/lib/auth/schemas";
import { safeNextPath } from "@/lib/auth/safe-next";

type RegisterValues = RegisterValuesType;

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const [socialPending, setSocialPending] = useState<"google" | "github" | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterValues) => {
    try {
      await registerWithPassword(values.displayName, values.email, values.password);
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

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
        <CardDescription>Start generating thumbnails with PixelAI.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="displayName">Name</Label>
            <Input
              id="displayName"
              type="text"
              autoComplete="name"
              aria-invalid={!!errors.displayName}
              {...register("displayName")}
            />
            {errors.displayName && (
              <p className="text-sm text-destructive">{errors.displayName.message}</p>
            )}
          </div>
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
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating account…" : "Create account"}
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
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-foreground underline">
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
