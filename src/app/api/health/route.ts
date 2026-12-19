import { NextResponse } from "next/server";
import { isStorageConfigured } from "@/lib/store";

export async function GET() {
  const storage = isStorageConfigured();
  return NextResponse.json({ ok: storage.mode !== "unconfigured", ...storage });
}
