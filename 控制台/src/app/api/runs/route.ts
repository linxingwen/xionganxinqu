import { NextResponse } from "next/server";
import { engine } from "@/lib/runner";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ runs: engine.list().slice(0, 50) });
}
