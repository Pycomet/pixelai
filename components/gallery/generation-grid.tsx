"use client";

import { useEffect, useState } from "react";
import { collection, query, where, orderBy, limit, onSnapshot, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/contexts/auth-context";
import { PROVIDER_META } from "@/lib/ai/provider-meta";
import type { GenerationDoc } from "@/lib/ai/generation-doc";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export interface Generation extends Omit<GenerationDoc, "createdAt"> {
  id: string;
  createdAt: Timestamp;
}

export function GenerationGrid() {
  const { user } = useAuth();
  const router = useRouter();
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, "generations"),
      where("uid", "==", user.uid),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Generation[];
      setGenerations(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleDelete = async (id: string, generation: Generation) => {
    if (!user) return;

    // Optimistic removal
    setGenerations((prev) => prev.filter((g) => g.id !== id));

    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/generations/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        // Revert optimistic removal on error, maintaining createdAt desc order
        setGenerations((prev) => {
          const withRestored = [...prev, generation];
          return withRestored.sort((a, b) => {
            const aTime = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : a.createdAt;
            const bTime = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : b.createdAt;
            return bTime - aTime;
          });
        });
        toast.error("Failed to delete generation");
        return;
      }

      toast.success("Generation deleted");
    } catch {
      // Revert optimistic removal on error, maintaining createdAt desc order
      setGenerations((prev) => {
        const withRestored = [...prev, generation];
        return withRestored.sort((a, b) => {
          const aTime = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : a.createdAt;
          const bTime = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : b.createdAt;
          return bTime - aTime;
        });
      });
      toast.error("Failed to delete generation");
    }
  };

  const handleRerun = (subject: string | undefined) => {
    if (!subject) return;
    router.push(`/dashboard?prompt=${encodeURIComponent(subject)}`);
  };

  if (loading) {
    return <div className="text-center py-8">Loading...</div>;
  }

  if (generations.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No generations yet</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {generations.map((gen) => {
        const createdDate = gen.createdAt instanceof Timestamp
          ? gen.createdAt.toDate()
          : new Date(gen.createdAt);
        const formattedDate = createdDate.toLocaleDateString();
        const subject = gen.spec?.subject ?? gen.prompt;
        const stylePreset = gen.spec?.stylePreset;

        return (
          <div key={gen.id} className="border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <div className="relative aspect-video bg-muted">
              <Image
                src={gen.blobUrl}
                alt={subject}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />
            </div>
            <div className="p-4 space-y-3">
              <div>
                <p className="text-sm font-medium line-clamp-2">{subject}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="inline-block px-2 py-1 bg-secondary text-secondary-foreground text-xs font-medium rounded">
                    {PROVIDER_META[gen.provider as keyof typeof PROVIDER_META]?.displayName || gen.provider}
                  </span>
                  {stylePreset && (
                    <span className="inline-block px-2 py-1 bg-muted text-muted-foreground text-xs font-medium rounded">
                      {stylePreset}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs text-muted-foreground">{formattedDate}</div>
              <div className="flex gap-2 pt-2 border-t">
                <Button
                  onClick={() => handleRerun(gen.spec?.subject)}
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  disabled={!gen.spec?.subject}
                >
                  Re-run
                </Button>
                <Button
                  onClick={() => handleDelete(gen.id, gen)}
                  variant="destructive"
                  size="sm"
                  className="flex-1"
                >
                  Delete
                </Button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
