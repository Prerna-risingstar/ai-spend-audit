import { NextResponse } from "next/server";
import OpenAI from "openai";
import { generateGeminiText, resolveGeminiApiKey } from "@/lib/gemini";

const openai = process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    : null;

export async function POST(req: Request) {
    try {
        const { auditResults, totalSavings, annualSavings, requirements, geminiApiKey } =
            await req.json();

        const generateFallback = () => {
            if (totalSavings > 500) {
                return `Based on your audit, you are significantly overspending across your AI stack, with potential annual savings of $${annualSavings}. Your current configuration includes redundancies or inefficient licensing that can be immediately optimized. We strongly recommend restructuring your subscriptions to capture these savings without sacrificing capability.`;
            } else if (totalSavings > 0) {
                return `Your AI stack is reasonably well-managed, but our audit identified $${totalSavings}/mo in potential optimizations. By adjusting specific licenses and eliminating duplicate tool capabilities, you can achieve an estimated annual savings of $${annualSavings} while maintaining your team's velocity.`;
            } else {
                return `Congratulations—your AI infrastructure spend is highly optimized. We found no obvious redundancies or misallocated seats in your current configuration. Continue monitoring your usage as your team scales to ensure you remain on the most cost-effective plans.`;
            }
        };

        const prompt = `
You are an expert financial auditor for software teams, specializing in AI infrastructure spend.
Your goal is to provide a concise, ~100-word personalized summary paragraph of the user's AI spend audit.

Audit Data:
${JSON.stringify({ auditResults, totalSavings, annualSavings, requirements }, null, 2)}

Instructions:
1. Write a single, cohesive paragraph (max 110 words).
2. Maintain a professional, advisory tone.
3. Highlight the most significant area of overspend or redundancy, and factor in any user requirements/budget if provided.
4. Conclude with a clear bottom line regarding their total potential annual savings.
5. Do not hallucinate numbers—only use the figures provided in the JSON.
`;

        // 1. Prefer Gemini AI
        if (resolveGeminiApiKey(geminiApiKey)) {
            try {
                const { text, modelUsed } = await generateGeminiText(prompt, {
                    apiKeyOverride: geminiApiKey,
                    temperature: 0.4,
                });
                return NextResponse.json({
                    summary: text.trim(),
                    poweredBy: "gemini",
                    modelUsed,
                });
            } catch (geminiErr) {
                console.warn("[API/GENERATE-SUMMARY] Gemini failed, checking OpenAI/fallback:", geminiErr);
            }
        }

        // 2. Fallback to OpenAI if available
        if (openai) {
            const response = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                    { role: "system", content: "You are a financial auditor for AI spend." },
                    { role: "user", content: prompt },
                ],
                max_tokens: 180,
                temperature: 0.5,
            });
            const summary = response.choices[0]?.message?.content || generateFallback();
            return NextResponse.json({ summary, poweredBy: "openai" });
        }

        // 3. Deterministic fallback
        return NextResponse.json({ summary: generateFallback(), poweredBy: "fallback" });
    } catch (error) {
        console.error("Error generating AI summary:", error);
        return NextResponse.json({
            summary:
                "Based on your data, we've identified clear areas for optimization. Review the line-item breakdown below to capture your savings.",
            poweredBy: "fallback",
        });
    }
}
