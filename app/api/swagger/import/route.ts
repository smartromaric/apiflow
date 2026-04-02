import { NextResponse } from "next/server";
import { parseOpenApiDocument } from "@/lib/swagger-parser";

type ImportBody =
  | {
      url: string;
      json?: never;
    }
  | {
      url?: never;
      json: unknown;
    };

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<ImportBody>;

    if (!body?.url && !body?.json) {
      return NextResponse.json(
        { error: "You must provide either `url` or `json`." },
        { status: 400 }
      );
    }

    let doc: unknown;
    if (body.url) {
      const res = await fetch(body.url);
      if (!res.ok) {
        return NextResponse.json(
          { error: `Failed to fetch OpenAPI document from URL` },
          { status: 400 }
        );
      }
      doc = await res.json();
    } else {
      doc = body.json;
    }

    if (!doc || typeof doc !== "object") {
      return NextResponse.json(
        { error: "Invalid OpenAPI document." },
        { status: 400 }
      );
    }

    const endpoints = parseOpenApiDocument(doc as any);
    return NextResponse.json({ endpoints });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message ?? "Unexpected error" },
      { status: 500 }
    );
  }
}

