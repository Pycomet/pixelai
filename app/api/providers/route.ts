import { NextResponse } from "next/server";
import { enabledProviders } from "@/lib/ai/registry";

export function GET() {
  return NextResponse.json({ providers: enabledProviders() });
}
