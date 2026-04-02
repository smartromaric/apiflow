import { NextResponse } from "next/server";
import { executeFlow } from "@/lib/flow-engine";
import type { Flow } from "@/types/flow";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Flow;

    if (!body || !Array.isArray(body.nodes) || !Array.isArray(body.edges)) {
      return NextResponse.json(
        { error: "Invalid flow payload." },
        { status: 400 }
      );
    }

    const context = await executeFlow(body);
    return NextResponse.json({ context });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message ?? "Unexpected error" },
      { status: 500 }
    );
  }
}

