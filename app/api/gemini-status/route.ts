import { NextResponse } from "next/server";
import { resolveGeminiApiKey } from "@/lib/gemini";

export async function GET() {
    const configured = Boolean(resolveGeminiApiKey());
    return NextResponse.json({
        configured,
        provider: "google-gemini",
    });
}
