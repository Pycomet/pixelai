import { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { GenerationGrid } from "@/components/gallery/generation-grid";

export const metadata: Metadata = {
  title: "History | PixelAI",
  description: "View your generation history",
};

export default function HistoryPage() {
  return (
    <AuthGate>
      <main className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Generation History</h1>
          <p className="text-gray-600 mt-2">View and manage your past generations</p>
        </div>
        <GenerationGrid />
      </main>
    </AuthGate>
  );
}
