import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { Skeleton } from "@/components/ui/skeleton";

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <Suspense fallback={<Skeleton className="h-96 w-full max-w-sm" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
