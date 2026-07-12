import { NextResponse } from "next/server";
import { enabledProviders } from "@/lib/ai/registry";

export function GET() {
  return NextResponse.json({
    providers: enabledProviders(),
    featureYtImport: process.env.FEATURE_YT_IMPORT === "1",
  });
}
