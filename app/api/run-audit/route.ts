import { NextResponse } from "next/server";
import { z } from "zod";
import { pricingData } from "@/data/pricing";
import { buildFallbackAuditReport } from "@/lib/audit-engine";
import { generateGeminiJson, resolveGeminiApiKey } from "@/lib/gemini";
import {
    AIInsightItem,
    AuditReportResponse,
    AuditRequest,
    AuditResult,
    MigrationStep,
    RecommendedStackItem,
} from "@/types/audit";

const ToolInputSchema = z.object({
    tool: z.string().min(1),
    plan: z.string().default("Standard"),
    monthlySpend: z.number().min(0),
    seats: z.number().min(1),
});

const RequirementsSchema = z
    .object({
        monthlyBudget: z.number().nullable().optional(),
        priority: z.enum(["cost", "balanced", "performance"]).default("balanced"),
        complianceNeeds: z.array(z.string()).default([]),
        requiredCapabilities: z.array(z.string()).default([]),
        customNotes: z.string().default(""),
    })
    .optional();

const RunAuditRequestSchema = z.object({
    tools: z.array(ToolInputSchema).min(1),
    teamSize: z.number().min(1),
    useCase: z.string().min(1),
    requirements: RequirementsSchema,
    geminiApiKey: z.string().optional(),
});

type GeminiAuditPayload = {
    results?: Array<{
        tool?: string;
        recommendedPlan?: string;
        savings?: number;
        reason?: string;
        severity?: "low" | "medium" | "high";
        actionType?: "keep" | "downgrade" | "consolidate" | "cancel" | "negotiate";
        requirementFit?: string;
        matchScore?: number;
    }>;
    executiveSummary?: string;
    recommendedStack?: RecommendedStackItem[];
    insights?: AIInsightItem[];
    migrationPlan?: MigrationStep[];
    requirementAlignmentScore?: number;
    requirementSummary?: string;
};

function normalizeGeminiResponse(
    geminiData: GeminiAuditPayload,
    auditReq: AuditRequest,
    modelUsed: string
): AuditReportResponse {
    const fallback = buildFallbackAuditReport(auditReq);
    const aiResults = Array.isArray(geminiData.results) ? geminiData.results : [];

    const mergedResults: AuditResult[] = auditReq.tools.map((inputTool, idx) => {
        const matchedAi =
            aiResults.find(
                (r) =>
                    r.tool &&
                    r.tool.toLowerCase().trim() === inputTool.tool.toLowerCase().trim()
            ) || aiResults[idx];

        const baseFallback = fallback.results[idx];
        if (!matchedAi) return baseFallback;

        const rawSavings = Number(matchedAi.savings ?? baseFallback.savings);
        const clampedSavings = Number.isFinite(rawSavings)
            ? Math.max(0, Math.min(inputTool.monthlySpend, Math.round(rawSavings)))
            : baseFallback.savings;

        const rawScore = Number(matchedAi.matchScore ?? baseFallback.matchScore ?? 80);
        const clampedScore = Number.isFinite(rawScore)
            ? Math.max(0, Math.min(100, Math.round(rawScore)))
            : 80;

        const validSeverities: ReadonlyArray<AuditResult["severity"]> = ["low", "medium", "high"];
        const severity: AuditResult["severity"] =
            matchedAi.severity && validSeverities.includes(matchedAi.severity)
                ? matchedAi.severity
                : baseFallback.severity;

        const validActions: ReadonlyArray<NonNullable<AuditResult["actionType"]>> = [
            "keep",
            "downgrade",
            "consolidate",
            "cancel",
            "negotiate",
        ];
        const actionType =
            matchedAi.actionType && validActions.includes(matchedAi.actionType)
                ? matchedAi.actionType
                : baseFallback.actionType;

        return {
            tool: inputTool.tool,
            currentSpend: inputTool.monthlySpend,
            originalPlan: inputTool.plan,
            seats: inputTool.seats,
            recommendedPlan: matchedAi.recommendedPlan?.trim() || baseFallback.recommendedPlan,
            savings: clampedSavings,
            reason: matchedAi.reason?.trim() || baseFallback.reason,
            severity,
            actionType,
            requirementFit: matchedAi.requirementFit?.trim() || baseFallback.requirementFit,
            matchScore: clampedScore,
        };
    });

    const recommendedStack =
        Array.isArray(geminiData.recommendedStack) && geminiData.recommendedStack.length > 0
            ? geminiData.recommendedStack.map((item) => ({
                  tool: String(item.tool || "AI Tool"),
                  tier: String(item.tier || "Pro"),
                  estimatedMonthlyCost: Math.max(0, Math.round(Number(item.estimatedMonthlyCost) || 0)),
                  coversCapabilities: Array.isArray(item.coversCapabilities)
                      ? item.coversCapabilities.map(String)
                      : [],
                  rationale: String(item.rationale || ""),
              }))
            : fallback.recommendedStack;

    const insights =
        Array.isArray(geminiData.insights) && geminiData.insights.length > 0
            ? geminiData.insights.slice(0, 6).map((ins, i) => ({
                  id: ins.id || `insight-${i}`,
                  type: ins.type || "summary",
                  icon: ins.icon || "✨",
                  label: ins.label || "AI Insight",
                  headline: ins.headline || "",
                  detail: ins.detail || "",
              }))
            : fallback.insights;

    const migrationPlan =
        Array.isArray(geminiData.migrationPlan) && geminiData.migrationPlan.length > 0
            ? geminiData.migrationPlan.map((step, i) => ({
                  step: Number(step.step) || i + 1,
                  title: String(step.title || "Optimize Plan"),
                  impactMonthly: Math.max(0, Math.round(Number(step.impactMonthly) || 0)),
                  effort:
                      step.effort === "low" || step.effort === "medium" || step.effort === "high"
                          ? step.effort
                          : "medium",
                  description: String(step.description || ""),
              }))
            : fallback.migrationPlan;

    const alignmentScore = Number(geminiData.requirementAlignmentScore);

    return {
        results: mergedResults,
        executiveSummary:
            geminiData.executiveSummary?.trim() || fallback.executiveSummary,
        recommendedStack,
        insights,
        migrationPlan,
        requirementAlignmentScore: Number.isFinite(alignmentScore)
            ? Math.max(0, Math.min(100, Math.round(alignmentScore)))
            : fallback.requirementAlignmentScore,
        requirementSummary:
            geminiData.requirementSummary?.trim() || fallback.requirementSummary,
        poweredBy: "gemini",
        modelUsed,
    };
}

export async function POST(req: Request) {
    try {
        const rawBody = await req.json();
        const parsed = RunAuditRequestSchema.safeParse(rawBody);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid audit input", details: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const { geminiApiKey, ...auditReq } = parsed.data;
        const apiKey = resolveGeminiApiKey(geminiApiKey);

        if (!apiKey) {
            const fallback = buildFallbackAuditReport(auditReq);
            return NextResponse.json({
                ...fallback,
                fallbackReason: "GEMINI_API_KEY not configured; used local rules engine.",
            });
        }

        const totalCurrentSpend = auditReq.tools.reduce((s, t) => s + t.monthlySpend, 0);
        const prompt = `You are Credex AI Spend Auditor, an expert FinOps and AI architecture consultant.
Analyze the user's current AI tool subscriptions strictly against THEIR specific requirements, budget, compliance needs, and custom notes.

REFERENCE MARKET PRICING (USD/seat/month unless API):
${JSON.stringify(pricingData, null, 2)}

USER INPUT:
- Team Size: ${auditReq.teamSize}
- Primary Use Case: ${auditReq.useCase}
- Current Total Monthly Spend: $${totalCurrentSpend}
- Current Tools: ${JSON.stringify(auditReq.tools, null, 2)}
- User Requirements:
  - Target Monthly Budget: ${auditReq.requirements?.monthlyBudget ? `$${auditReq.requirements.monthlyBudget}/mo` : "Not specified"}
  - Optimization Strategy: ${auditReq.requirements?.priority || "balanced"} ("cost" = aggressive savings/open-source/free tiers, "balanced" = best ROI without losing productivity, "performance" = keep frontier power while cutting only clear overlap)
  - Compliance & Security Constraints: ${auditReq.requirements?.complianceNeeds?.length ? auditReq.requirements.complianceNeeds.join(", ") : "None specified"}
  - Required Capabilities: ${auditReq.requirements?.requiredCapabilities?.length ? auditReq.requirements.requiredCapabilities.join(", ") : "General AI"}
  - Custom User Notes / Pain Points: ${auditReq.requirements?.customNotes || "None provided"}

CRITICAL RULES:
1. Return one entry in "results" for EVERY tool in Current Tools, matching the exact "tool" name.
2. "savings" must be a realistic whole-dollar integer between 0 and that tool's "monthlySpend". Never suggest savings greater than current monthlySpend.
3. Respect Compliance Constraints! If SOC2 / Zero Data Retention / HIPAA / SSO is required, do NOT tell them to downgrade a Team/Business privacy plan to a consumer plan that trains on user data—instead keep it or recommend an enterprise API alternative.
4. Respect Required Capabilities! Do not cancel the only tool providing a capability they marked as required unless another tool in their stack or your recommendedStack covers it.
5. Directly address their Custom User Notes and Target Monthly Budget in "executiveSummary", "requirementSummary", and "recommendedStack".
6. In "recommendedStack", design the ideal consolidated stack tailored to their exact requirements and team size (realistic pricing).
7. Return 5 insights in "insights" covering: summary, requirement, anomaly, forecast, risk.

Respond with ONLY valid JSON matching this schema:
{
  "results": [
    {
      "tool": "exact tool name from input",
      "recommendedPlan": "short recommended plan/action",
      "savings": 0,
      "reason": "clear 1-2 sentence explanation referencing their requirements",
      "severity": "low" | "medium" | "high",
      "actionType": "keep" | "downgrade" | "consolidate" | "cancel" | "negotiate",
      "requirementFit": "short note on how it fits their requirements",
      "matchScore": 85
    }
  ],
  "executiveSummary": "Cohesive ~90-120 word executive summary referencing their exact requirements, budget, and total savings.",
  "recommendedStack": [
    {
      "tool": "Tool Name",
      "tier": "Plan / Tier",
      "estimatedMonthlyCost": 100,
      "coversCapabilities": ["Capability 1"],
      "rationale": "Why this fits their requirements"
    }
  ],
  "insights": [
    {
      "id": "summary",
      "type": "summary",
      "icon": "📊",
      "label": "Spending Summary",
      "headline": "Short bold headline",
      "detail": "Actionable 1-2 sentence detail"
    }
  ],
  "migrationPlan": [
    {
      "step": 1,
      "title": "Action title",
      "impactMonthly": 50,
      "effort": "low" | "medium" | "high",
      "description": "Exact step to take"
    }
  ],
  "requirementAlignmentScore": 82,
  "requirementSummary": "1 sentence summarizing budget & requirement alignment."
}`;

        try {
            const { data, modelUsed } = await generateGeminiJson<GeminiAuditPayload>(prompt, {
                apiKeyOverride: geminiApiKey,
                temperature: 0.25,
            });
            const normalized = normalizeGeminiResponse(data, auditReq, modelUsed);
            return NextResponse.json(normalized);
        } catch (geminiErr) {
            console.error("[API/RUN-AUDIT] Gemini failed, using fallback:", geminiErr);
            const fallback = buildFallbackAuditReport(auditReq);
            const reason =
                geminiErr instanceof Error ? geminiErr.message : "Gemini request failed";
            return NextResponse.json({
                ...fallback,
                fallbackReason: reason,
            });
        }
    } catch (error) {
        console.error("[API/RUN-AUDIT] Critical error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
