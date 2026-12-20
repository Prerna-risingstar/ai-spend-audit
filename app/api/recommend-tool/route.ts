import { NextResponse } from "next/server";
import OpenAI from "openai";
import { generateGeminiJson, resolveGeminiApiKey } from "@/lib/gemini";

const openai = process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    : null;

type RecommendPayload = {
    recommendedTool: string;
    reasoning: string;
    proTip: string;
    estimatedMonthlyCost?: string;
    fitsRequirements?: boolean;
};

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const task: string = body.task;
        let userStack = body.userStack;
        const requirements = body.requirements;
        const teamSize = body.teamSize;
        const useCase = body.useCase;
        const geminiApiKey = body.geminiApiKey;

        if (!task || !task.trim()) {
            return NextResponse.json({ error: "Missing query" }, { status: 400 });
        }

        const taskLower = task.toLowerCase().trim();

        // Conversational handling for pure greetings
        const greetings = ["hi", "hello", "hey", "hola", "yo", "good morning", "good afternoon"];
        const simpleHelp = ["i want help", "help me", "what can you do", "who are you"];

        if (
            (greetings.some((g) => taskLower === g || taskLower.startsWith(`${g} `)) &&
                taskLower.length < 25) ||
            simpleHelp.some((h) => taskLower.includes(h))
        ) {
            return NextResponse.json({
                recommendedTool: "Credex Gemini AI Concierge",
                reasoning:
                    "Hello! I'm your Credex AI Concierge powered by Google Gemini. Share your workflow, budget, or compliance needs—or ask which tool in your stack handles a task best—and I'll give you a tailored recommendation.",
                proTip:
                    "Try asking: \"Should we keep both Cursor and Copilot under a $300/mo budget?\" or \"Which model fits SOC2 coding workflows?\"",
                isConversational: true,
            });
        }

        if (!userStack || userStack.length === 0) {
            userStack = [
                { tool: "ChatGPT (GPT-4o)", plan: "Plus" },
                { tool: "Claude", plan: "Pro" },
                { tool: "Perplexity AI", plan: "Pro" },
                { tool: "Cursor", plan: "Pro" },
                { tool: "Gemini", plan: "Advanced" },
            ];
        }

        const toolSummary = (userStack as Array<{ tool: string; originalPlan?: string; plan?: string }>)
            .map((t) => `${t.tool}${t.originalPlan || t.plan ? ` (${t.originalPlan || t.plan})` : ""}`)
            .join(", ");

        const requirementsContext = requirements
            ? `
User Requirements & Constraints:
- Team Size: ${teamSize || "Not specified"}
- Primary Use Case: ${useCase || "Not specified"}
- Target Monthly Budget: ${requirements.monthlyBudget ? `$${requirements.monthlyBudget}/mo` : "Flexible"}
- Optimization Priority: ${requirements.priority || "balanced"}
- Compliance Needs: ${requirements.complianceNeeds?.length ? requirements.complianceNeeds.join(", ") : "None"}
- Required Capabilities: ${requirements.requiredCapabilities?.length ? requirements.requiredCapabilities.join(", ") : "Not specified"}
- Custom Notes: ${requirements.customNotes || "None"}`
            : "";

        // 1. Try Gemini AI
        if (resolveGeminiApiKey(geminiApiKey)) {
            try {
                const prompt = `You are Credex AI Concierge, a sharp AI Spend & Workflow Strategist.
The user currently has these tools in their stack: ${toolSummary}.
${requirementsContext}

User Question / Requirement: "${task}"

Give a direct, tailored answer respecting their stack, budget, priority, and compliance constraints.
Return ONLY valid JSON:
{
  "recommendedTool": "Best tool or action name",
  "reasoning": "Clear 2-3 sentence tailored recommendation referencing their stack and requirements",
  "proTip": "Concrete cost-saving or workflow tip",
  "estimatedMonthlyCost": "Optional short cost estimate e.g. $20/seat or $0 (already in stack)",
  "fitsRequirements": true
}`;

                const { data, modelUsed } = await generateGeminiJson<RecommendPayload>(prompt, {
                    apiKeyOverride: geminiApiKey,
                    temperature: 0.35,
                });
                return NextResponse.json({ ...data, poweredBy: "gemini", modelUsed });
            } catch (geminiErr) {
                console.warn("[API/RECOMMEND-TOOL] Gemini error, falling back:", geminiErr);
            }
        }

        // 2. Try OpenAI
        if (openai) {
            const response = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                    { role: "system", content: "You are an AI tool & spend consultant. Reply only in valid JSON." },
                    {
                        role: "user",
                        content: `User stack: ${toolSummary}. ${requirementsContext} Question: ${task}. Return JSON: {"recommendedTool", "reasoning", "proTip"}`,
                    },
                ],
                response_format: { type: "json_object" },
            });
            return NextResponse.json({
                ...JSON.parse(response.choices[0]?.message?.content || "{}"),
                poweredBy: "openai",
            });
        }

        // 3. Requirements-aware local fallback
        const stackLower = (userStack as Array<{ tool: string }>).map((t) => String(t.tool).toLowerCase());
        const needsPrivacy = requirements?.complianceNeeds?.some(
            (c: string) => c.includes("SOC2") || c.includes("HIPAA")
        );
        let winner = userStack[0].tool;
        let reason =
            "This tool offers the most balanced capability-to-cost ratio for your stated requirements.";
        let tip = "Consolidate overlapping seats first before adding new subscriptions.";

        if (taskLower.includes("code") || taskLower.includes("program") || taskLower.includes("react") || taskLower.includes("ide")) {
            winner = stackLower.some((s: string) => s.includes("cursor"))
                ? needsPrivacy
                    ? "Cursor Business"
                    : "Cursor Pro"
                : "Claude / Cursor";
            reason = `${winner} provides codebase-wide context and agentic refactoring, eliminating the need to pay separately for GitHub Copilot.`;
            tip = needsPrivacy
                ? "Enable Enforced Privacy Mode in Cursor Business to satisfy zero-data-retention requirements."
                : "Use Pro ($20/mo) rather than Business unless you strictly need org-wide SOC2 billing controls.";
        } else if (taskLower.includes("research") || taskLower.includes("search") || taskLower.includes("citation")) {
            winner = stackLower.some((s: string) => s.includes("perplexity"))
                ? "Perplexity Pro"
                : "Gemini / ChatGPT Search";
            reason = `${winner} excels at live web retrieval with source citations, preventing stale answers.`;
            tip = "If your budget is tight, Gemini and ChatGPT already cover general web search without an extra $20/seat.";
        } else if (taskLower.includes("write") || taskLower.includes("content") || taskLower.includes("jasper") || taskLower.includes("copy")) {
            winner = stackLower.some((s: string) => s.includes("claude"))
                ? "Claude (Projects)"
                : "ChatGPT (Custom GPTs)";
            reason =
                "Native frontier models with saved brand-voice instructions outperform high-priced copywriting wrappers like Jasper ($49-$69/seat).";
            tip = "Cancel wrapper tools and upload your style guide into a shared Claude Project or Custom GPT.";
        } else if (taskLower.includes("cancel") || taskLower.includes("redundant") || taskLower.includes("save") || taskLower.includes("budget")) {
            winner = "Credex Consolidation Plan";
            reason =
                "Your biggest immediate wins come from removing Copilot when using Cursor/Windsurf, and replacing single-purpose writing wrappers with Claude or ChatGPT.";
            tip = requirements?.monthlyBudget
                ? `Run the full audit above with your $${requirements.monthlyBudget}/mo target budget to get exact seat cuts.`
                : "Set a target monthly budget in the Requirements section above to see exact savings targets.";
        }

        return NextResponse.json({
            recommendedTool: winner,
            reasoning: reason,
            proTip: tip,
            poweredBy: "rules-fallback",
        });
    } catch (error) {
        console.error("Error in recommend-tool:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
