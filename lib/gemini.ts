import { GoogleGenerativeAI } from "@google/generative-ai";

const GEMINI_MODEL_CANDIDATES = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
];

export function resolveGeminiApiKey(overrideKey?: string | null): string | null {
    const trimmedOverride = overrideKey?.trim();
    if (trimmedOverride) return trimmedOverride;

    const envKey =
        process.env.GEMINI_API_KEY?.trim() ||
        process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();

    if (!envKey || envKey.includes("your_") || envKey.includes("placeholder")) {
        return null;
    }

    return envKey;
}

export function extractJsonFromGeminiText(raw: string): string {
    const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        return cleaned.slice(firstBrace, lastBrace + 1);
    }
    return cleaned;
}

export async function generateGeminiText(
    prompt: string,
    options?: {
        apiKeyOverride?: string | null;
        jsonMode?: boolean;
        temperature?: number;
    }
): Promise<{ text: string; modelUsed: string }> {
    const apiKey = resolveGeminiApiKey(options?.apiKeyOverride);
    if (!apiKey) {
        throw new Error("GEMINI_API_KEY_MISSING");
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    let lastError: unknown = null;

    for (const modelName of GEMINI_MODEL_CANDIDATES) {
        try {
            const model = genAI.getGenerativeModel({
                model: modelName,
                generationConfig: {
                    temperature: options?.temperature ?? 0.35,
                    ...(options?.jsonMode ? { responseMimeType: "application/json" } : {}),
                },
            });
            const result = await model.generateContent(prompt);
            const text = result.response.text();
            if (text && text.trim().length > 0) {
                return { text, modelUsed: modelName };
            }
        } catch (err) {
            lastError = err;
            const msg = err instanceof Error ? err.message : String(err);
            // If key is invalid/unauthorized, fail immediately instead of retrying other models
            if (msg.includes("API_KEY_INVALID") || msg.includes("401") || msg.includes("403")) {
                throw err;
            }
        }
    }

    throw lastError instanceof Error ? lastError : new Error("All Gemini models failed");
}

export async function generateGeminiJson<T>(
    prompt: string,
    options?: { apiKeyOverride?: string | null; temperature?: number }
): Promise<{ data: T; modelUsed: string }> {
    const { text, modelUsed } = await generateGeminiText(prompt, {
        apiKeyOverride: options?.apiKeyOverride,
        jsonMode: true,
        temperature: options?.temperature ?? 0.25,
    });
    const jsonStr = extractJsonFromGeminiText(text);
    const data = JSON.parse(jsonStr) as T;
    return { data, modelUsed };
}
