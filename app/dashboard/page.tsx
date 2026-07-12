import { Suspense } from "react";
import { AuthGate } from "@/components/auth/auth-gate";
import { Generator } from "@/components/generator/generator";

export default function DashboardPage() {
  return (
    <AuthGate>
      <main className="mx-auto grid max-w-7xl gap-8 p-6 lg:grid-cols-[380px_1fr]">
        <Suspense>
          <Generator />
        </Suspense>
      </main>
    </AuthGate>
  );
}
