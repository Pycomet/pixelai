import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/register-form";
import { Skeleton } from "@/components/ui/skeleton";

export default function RegisterPage() {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <Suspense fallback={<Skeleton className="h-96 w-full max-w-sm" />}>
        <RegisterForm />
      </Suspense>
    </div>
  );
}
