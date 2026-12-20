import {
    AIInsightItem,
    AuditActionType,
    AuditReportResponse,
    AuditRequest,
    AuditResult,
    MigrationStep,
    RecommendedStackItem,
} from "@/types/audit";
import { pricingData } from "@/data/pricing";

export function generateAudit(data: AuditRequest): AuditResult[] {
    const results: AuditResult[] = [];
    const toolNames = data.tools.map((t) => t.tool.toLowerCase());
    const req = data.requirements;
    const priority = req?.priority ?? "balanced";
    const compliance = req?.complianceNeeds ?? [];
    const capabilities = req?.requiredCapabilities ?? [];
    const needsPrivacy = compliance.some(
        (c) => c.includes("SOC2") || c.includes("HIPAA") || c.includes("SSO")
    );
    const needsWebSearch = capabilities.includes("Real-Time Web Search");
    const needsTranscription = capabilities.includes("Meeting Notes & Transcription");
    const needsMedia = capabilities.includes("Image / Video / Audio Gen");

    data.tools.forEach((tool) => {
        const name = tool.tool.toLowerCase();
        const plan = tool.plan.toLowerCase();
        const seats = Math.max(1, Number(tool.seats) || 1);
        const monthlySpend = Math.max(0, Number(tool.monthlySpend) || 0);

        let savings = 0;
        let recommendedPlan = tool.plan || "Current Plan";
        let reason = "Your usage appears aligned with your current plan and requirements.";
        let severity: "low" | "medium" | "high" = "low";
        let actionType: AuditActionType = "keep";
        let requirementFit = "Aligned with stated workflows.";
        let matchScore = 82;

        // ChatGPT Logic
        if (name.includes("chatgpt")) {
            if (plan.includes("team") && seats < 2) {
                recommendedPlan = "ChatGPT Plus";
                savings = monthlySpend - seats * pricingData.chatgpt.plus;
                reason =
                    "ChatGPT Team requires a 2-seat minimum. For a single user, ChatGPT Plus delivers the same models at lower cost.";
                severity = "medium";
                actionType = "downgrade";
                matchScore = 76;
            } else if (
                plan.includes("team") &&
                needsPrivacy &&
                priority !== "cost"
            ) {
                recommendedPlan = "Keep ChatGPT Team (Privacy Required)";
                savings = 0;
                reason =
                    "Your compliance requirements include SOC2/Team Privacy. ChatGPT Team excludes workspace data from training, making the seat premium justified.";
                severity = "low";
                actionType = "keep";
                requirementFit = "Required for Team/ZDR data privacy.";
                matchScore = 94;
            } else if (monthlySpend > 250) {
                recommendedPlan = "OpenAI API / Usage-Based";
                savings = Math.floor(monthlySpend * (priority === "cost" ? 0.3 : 0.25));
                reason =
                    "High recurring subscription spend often exceeds token consumption. Moving heavy workflows to API billing saves ~25-30%.";
                severity = "high";
                actionType = "downgrade";
                matchScore = 70;
            } else if (
                priority === "cost" &&
                (toolNames.some((n) => n.includes("claude")) ||
                    toolNames.some((n) => n.includes("gemini")))
            ) {
                recommendedPlan = "Consolidate Frontier Chat";
                savings = Math.floor(monthlySpend * 0.5);
                reason =
                    "Under a Cost-First strategy, paying for multiple general frontier chat subscriptions creates overlap.";
                severity = "medium";
                actionType = "consolidate";
                matchScore = 64;
            }
        }

        // Claude Logic
        else if (name.includes("claude") && !name.includes("api")) {
            if (plan.includes("team") && seats < 5 && !needsPrivacy) {
                recommendedPlan = "Claude Pro";
                savings = monthlySpend - seats * pricingData.claude.pro;
                reason =
                    "Claude Team enforces a 5-seat minimum ($150/mo floor). For under 5 seats without enterprise admin needs, Pro gives the same model access for far less.";
                severity = "high";
                actionType = "downgrade";
                matchScore = 68;
            } else if (plan.includes("team") && needsPrivacy) {
                recommendedPlan = "Keep Claude Team";
                savings = 0;
                reason =
                    "Claude Team provides centralized admin controls and zero training on workspace data, matching your compliance constraints.";
                severity = "low";
                actionType = "keep";
                requirementFit = "Satisfies SOC2 / Team Admin compliance.";
                matchScore = 92;
            }
        }

        // Cursor Logic
        else if (name.includes("cursor")) {
            if (plan.includes("business") && seats <= 3 && !needsPrivacy) {
                recommendedPlan = "Cursor Pro";
                savings = monthlySpend - seats * pricingData.cursor.pro;
                reason =
                    "Cursor Business ($40/seat) doubles the Pro ($20/seat) cost mainly for org-wide privacy enforcement and billing. Small teams without strict SOC2 mandates save 50% on Pro.";
                severity = "medium";
                actionType = "downgrade";
                matchScore = 75;
            } else if (plan.includes("business") && needsPrivacy) {
                recommendedPlan = "Keep Cursor Business (Enforced Privacy)";
                savings = 0;
                reason =
                    "Enforced privacy mode and centralized org billing in Cursor Business align directly with your SOC2 / Zero Data Retention requirement.";
                severity = "low";
                actionType = "keep";
                requirementFit = "Enforces zero-data-retention across devs.";
                matchScore = 96;
            } else if (priority === "cost" && seats >= 3) {
                recommendedPlan = "Evaluate Windsurf Pro ($15/seat)";
                savings = Math.max(0, monthlySpend - seats * pricingData.windsurf.pro);
                reason =
                    "Under a Cost-First goal, Windsurf Pro offers competitive agentic IDE workflows at $15/seat.";
                severity = "medium";
                actionType = "consolidate";
                matchScore = 78;
            }
        }

        // GitHub Copilot Logic
        else if (name.includes("copilot")) {
            if (
                toolNames.some((n) => n.includes("cursor") || n.includes("windsurf"))
            ) {
                recommendedPlan = "Cancel GitHub Copilot";
                savings = monthlySpend;
                reason =
                    "You are paying for both an AI-native IDE (Cursor/Windsurf) and GitHub Copilot. Modern AI IDEs include native tab-autocomplete and chat, making Copilot redundant.";
                severity = "high";
                actionType = "cancel";
                requirementFit = "Redundant overlap with AI-native IDE.";
                matchScore = 30;
            } else if (
                data.useCase !== "Coding" &&
                !data.useCase.includes("Mixed") &&
                !capabilities.includes("Code Generation & IDE")
            ) {
                recommendedPlan = "Cancel Copilot";
                savings = monthlySpend;
                reason = `Copilot is a dedicated coding assistant, yet neither your primary use case (${data.useCase}) nor required capabilities prioritize coding.`;
                severity = "medium";
                actionType = "cancel";
                matchScore = 35;
            }
        }

        // Windsurf Logic
        else if (name.includes("windsurf")) {
            if ((plan.includes("business") || plan.includes("team")) && seats < 3 && !needsPrivacy) {
                recommendedPlan = "Windsurf Pro";
                savings = monthlySpend - seats * pricingData.windsurf.pro;
                reason =
                    "Windsurf Business is $29/user vs. $15/user on Pro. Without strict enterprise admin needs, Pro cuts spend by 48%.";
                severity = "medium";
                actionType = "downgrade";
                matchScore = 78;
            }
        }

        // Gemini Logic
        else if (name.includes("gemini")) {
            if (
                priority !== "performance" &&
                (toolNames.some((n) => n.includes("chatgpt")) ||
                    toolNames.some((n) => n.includes("claude")))
            ) {
                recommendedPlan = "Consolidate or Downgrade to Gemini Free / API";
                savings = monthlySpend;
                reason =
                    "Maintaining Gemini Advanced alongside ChatGPT or Claude creates subscription overlap unless you specifically rely on Google Workspace integration or 2M-token context.";
                severity = "medium";
                actionType = "consolidate";
                matchScore = 62;
            }
        }

        // Perplexity Logic
        else if (name.includes("perplexity")) {
            if (
                !needsWebSearch &&
                (toolNames.some((n) => n.includes("chatgpt")) ||
                    toolNames.some((n) => n.includes("claude")))
            ) {
                recommendedPlan = "Cancel Perplexity Pro";
                savings = monthlySpend;
                reason =
                    "Real-Time Web Search wasn't marked as a critical requirement, and ChatGPT/Claude include built-in browsing.";
                severity = "medium";
                actionType = "cancel";
                matchScore = 55;
            } else if (needsWebSearch) {
                recommendedPlan = "Keep Perplexity (Targeted Seats Only)";
                savings = seats > 2 ? Math.floor(monthlySpend * 0.4) : 0;
                reason =
                    "Real-Time Web Search is a core requirement. Keep Perplexity for research-heavy team members and trim unused seats.";
                severity = savings > 0 ? "medium" : "low";
                actionType = savings > 0 ? "downgrade" : "keep";
                requirementFit = "Directly covers Real-Time Web Search.";
                matchScore = 90;
            }
        }

        // Jasper / Copy.ai Logic
        else if (name.includes("jasper") || name.includes("copy.ai")) {
            if (
                toolNames.some((n) => n.includes("chatgpt") || n.includes("claude"))
            ) {
                recommendedPlan = "Cancel & Migrate Prompts to Claude/ChatGPT";
                savings = monthlySpend;
                reason =
                    "Jasper/Copy.ai ($49-$69/seat) wraps frontier models you already pay for. Custom GPTs or Claude Projects replicate brand-voice workflows at 0 incremental license cost.";
                severity = "high";
                actionType = "cancel";
                requirementFit = "High-cost wrapper duplicating existing LLMs.";
                matchScore = 40;
            } else if (priority === "cost") {
                recommendedPlan = "Switch to Claude Pro ($20/seat)";
                savings = Math.max(0, monthlySpend - seats * pricingData.claude.pro);
                reason =
                    "Replacing dedicated copywriting wrappers with Claude Pro cuts per-seat cost by 60%+ with stronger long-form tone.";
                severity = "high";
                actionType = "consolidate";
                matchScore = 55;
            }
        }

        // Fireflies / Otter Logic
        else if (name.includes("fireflies") || name.includes("otter")) {
            if (!needsTranscription) {
                recommendedPlan = "Downgrade to Free Tier / Pause";
                savings = Math.floor(monthlySpend * 0.7);
                reason =
                    "Meeting transcription is not listed in your required capabilities. Free tiers or built-in Google Meet/Zoom captions can cover occasional calls.";
                severity = "medium";
                actionType = "downgrade";
                matchScore = 52;
            } else if (seats > 3) {
                recommendedPlan = "Consolidate to Shared Recorder Seats";
                savings = Math.floor(monthlySpend * 0.4);
                reason =
                    "You need transcription, but not every attendee needs a paid host license. Sharing 2-3 recorder seats cuts spend by ~40%.";
                severity = "medium";
                actionType = "downgrade";
                requirementFit = "Covers Meeting Transcription at lower seat count.";
                matchScore = 82;
            }
        }

        // DeepSeek Logic
        else if (name.includes("deepseek")) {
            reason =
                "DeepSeek delivers frontier-tier reasoning at fraction-of-a-cent API pricing. Verify compliance constraints before sending regulated PII.";
            severity = needsPrivacy ? "medium" : "low";
            actionType = "keep";
            requirementFit = needsPrivacy
                ? "Caution: host open weights privately for SOC2/HIPAA."
                : "Ultra-low cost-per-token fit.";
            matchScore = needsPrivacy ? 60 : 95;
        }

        // Midjourney / Media Gen Logic
        else if (name.includes("midjourney") || name.includes("pika") || name.includes("runway")) {
            if (
                !needsMedia &&
                data.useCase !== "Image & Video Gen" &&
                data.useCase !== "Writing & Content"
            ) {
                recommendedPlan = "Downgrade to Basic or Pause";
                savings = Math.floor(monthlySpend * 0.5);
                reason =
                    "Media generation isn't a primary required capability. Pausing idle seats or dropping to Basic recovers ~50%.";
                severity = "medium";
                actionType = "downgrade";
                matchScore = 58;
            }
        }

        // API Direct Logic (OpenAI / Anthropic)
        else if (name.includes("api")) {
            if (monthlySpend > 250) {
                recommendedPlan = "Prompt Caching + Tiered Model Routing (Flash/Mini)";
                savings = Math.floor(monthlySpend * 0.25);
                reason =
                    "At >$250/mo API spend, routing classification/extraction tasks to Gemini Flash or GPT-4o-mini with prompt caching typically cuts API bills by 25-40%.";
                severity = "high";
                actionType = "negotiate";
                requirementFit = "Supports High-Volume API / Automation.";
                matchScore = 86;
            } else {
                reason = "API spend is lean and proportional to usage.";
                severity = "low";
                actionType = "keep";
                matchScore = 90;
            }
        }

        // Custom / Default Fallback
        else {
            if (monthlySpend > 500) {
                recommendedPlan = "Negotiate Annual / Seat Audit";
                savings = Math.floor(monthlySpend * 0.15);
                reason =
                    "Spend over $500/mo on a single vendor qualifies for 15%+ annual commitment discounts and inactive-seat reclamation.";
                severity = "medium";
                actionType = "negotiate";
                matchScore = 72;
            }
        }

        if (savings < 0) savings = 0;
        if (savings > monthlySpend) savings = monthlySpend;

        results.push({
            tool: tool.tool,
            currentSpend: monthlySpend,
            originalPlan: tool.plan || "Standard",
            seats,
            recommendedPlan,
            savings,
            reason,
            severity,
            actionType,
            requirementFit,
            matchScore,
        });
    });

    return results;
}

export function buildFallbackAuditReport(data: AuditRequest): AuditReportResponse {
    const results = generateAudit(data);
    const totalSpend = results.reduce((s, r) => s + r.currentSpend, 0);
    const totalSavings = results.reduce((s, r) => s + r.savings, 0);
    const optimizedSpend = Math.max(0, totalSpend - totalSavings);
    const annualSavings = totalSavings * 12;
    const req = data.requirements;
    const budget = req?.monthlyBudget;
    const seats = Math.max(1, Number(data.teamSize) || 1);

    const budgetNote =
        budget && budget > 0
            ? optimizedSpend <= budget
                ? `Optimized spend ($${optimizedSpend}/mo) meets your $${budget}/mo target budget with $${budget - optimizedSpend}/mo headroom.`
                : `Optimized spend ($${optimizedSpend}/mo) still exceeds your $${budget}/mo budget by $${optimizedSpend - budget}/mo — consider seat-sharing or API routing.`
            : "No hard monthly budget cap was specified.";

    const executiveSummary =
        totalSavings > 0
            ? `Based on your ${seats}-person ${data.useCase} workflow (${req?.priority ?? "balanced"} strategy), we identified $${totalSavings}/mo ($${annualSavings}/yr) in recoverable AI spend across ${results.length} tools. ${budgetNote} Prioritizing overlap removal and right-sizing seat tiers preserves your required capabilities while cutting waste.`
            : `Your ${seats}-person AI stack ($${totalSpend}/mo) is already well-aligned with your ${req?.priority ?? "balanced"} requirements. ${budgetNote}`;

    const recommendedStack: RecommendedStackItem[] = [];
    const caps = req?.requiredCapabilities ?? [];
    const needsPrivacy = (req?.complianceNeeds ?? []).some(
        (c) => c.includes("SOC2") || c.includes("HIPAA") || c.includes("SSO")
    );

    if (caps.includes("Code Generation & IDE") || data.useCase === "Coding") {
        const unitCost = req?.priority === "cost" && !needsPrivacy ? 15 : needsPrivacy ? 40 : 20;
        recommendedStack.push({
            tool: req?.priority === "cost" && !needsPrivacy ? "Windsurf" : "Cursor",
            tier: needsPrivacy ? "Business" : "Pro",
            estimatedMonthlyCost: unitCost * Math.min(seats, 10),
            coversCapabilities: ["Code Generation & IDE"],
            rationale: needsPrivacy
                ? "Enforced zero-data-retention privacy mode for engineering codebases."
                : "Consolidates IDE completions and agentic editing without needing Copilot.",
        });
    }

    recommendedStack.push({
        tool: "Gemini 2.5 Flash / Claude",
        tier: needsPrivacy ? "Team / Enterprise API" : "Pro / API",
        estimatedMonthlyCost: Math.min(seats, 5) * 20,
        coversCapabilities: [
            "Long-Context Docs / PDFs",
            ...(caps.includes("Real-Time Web Search") ? ["Real-Time Web Search"] : []),
        ],
        rationale:
            "Single frontier assistant covering writing, analysis, and long-context PDFs without multi-LLM subscription sprawl.",
    });

    if (caps.includes("High-Volume API / Automation")) {
        recommendedStack.push({
            tool: "Gemini API (Flash + Pro Routing)",
            tier: "Pay-as-you-go",
            estimatedMonthlyCost: 25,
            coversCapabilities: ["High-Volume API / Automation"],
            rationale:
                "Route routine extraction/classification to Gemini Flash and reserve Pro reasoning for complex edge cases.",
        });
    }

    const migrationPlan: MigrationStep[] = results
        .filter((r) => r.savings > 0)
        .sort((a, b) => b.savings - a.savings)
        .map((r, idx) => ({
            step: idx + 1,
            title: `${r.tool} → ${r.recommendedPlan}`,
            impactMonthly: r.savings,
            effort: r.actionType === "cancel" ? "low" : "medium",
            description: r.reason,
        }));

    const topTool = [...results].sort((a, b) => b.currentSpend - a.currentSpend)[0];
    const highRisk = results.filter((r) => r.severity === "high");

    const insights: AIInsightItem[] = [
        {
            id: "summary",
            type: "summary",
            icon: "📊",
            label: "Spending Summary",
            headline: `Current stack totals $${totalSpend}/mo across ${results.length} tool${results.length === 1 ? "" : "s"}.`,
            detail: topTool
                ? `${topTool.tool} represents your largest line item at $${topTool.currentSpend}/mo.`
                : "No tools configured.",
        },
        {
            id: "requirement",
            type: "requirement",
            icon: "🎯",
            label: "Requirement Fit",
            headline: budget
                ? optimizedSpend <= budget
                    ? `Target budget ($${budget}/mo) is achievable!`
                    : `$${optimizedSpend - budget}/mo above your $${budget}/mo target.`
                : `Aligned for ${(req?.priority ?? "balanced").toUpperCase()} optimization.`,
            detail: budgetNote,
        },
        {
            id: "anomaly",
            type: "anomaly",
            icon: "⚠️",
            label: "Overlap & Waste",
            headline:
                highRisk.length > 0
                    ? `${highRisk[0].tool} flagged as highest-impact leak.`
                    : "No severe tier mismatches detected.",
            detail:
                highRisk.length > 0
                    ? highRisk[0].reason
                    : "Your current seat counts and tiers appear proportionate.",
        },
        {
            id: "forecast",
            type: "forecast",
            icon: "📈",
            label: "12-Month Trajectory",
            headline: `Recover $${annualSavings.toLocaleString()}/yr by executing ${migrationPlan.length} change${migrationPlan.length === 1 ? "" : "s"}.`,
            detail: `Optimized spend drops from $${totalSpend}/mo to $${optimizedSpend}/mo.`,
        },
        {
            id: "risk",
            type: "risk",
            icon: "🛡️",
            label: "Compliance & Risk",
            headline: needsPrivacy
                ? `Protected ${(req?.complianceNeeds ?? []).join(", ")} constraints.`
                : "No strict compliance blockers reported.",
            detail: needsPrivacy
                ? "Recommendations preserved zero-data-retention / team admin tiers where required."
                : "Consider enabling zero-data-retention before scaling proprietary code or customer PII.",
        },
    ];

    const avgMatch =
        results.length > 0
            ? Math.round(results.reduce((s, r) => s + (r.matchScore ?? 80), 0) / results.length)
            : 85;

    return {
        results,
        executiveSummary,
        recommendedStack,
        insights,
        migrationPlan,
        requirementAlignmentScore: avgMatch,
        requirementSummary: budgetNote,
        poweredBy: "rules-fallback",
    };
}
