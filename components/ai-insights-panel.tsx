"use client";

import { useEffect, useMemo, useState } from "react";
import { AIInsightItem, AuditResult } from "@/types/audit";

type Props = {
    results: AuditResult[];
    aiInsights?: AIInsightItem[];
};

type StyledInsight = AIInsightItem & {
    color: string;
    borderColor: string;
    iconBg: string;
    labelColor: string;
};

const STYLE_BY_TYPE: Record<
    AIInsightItem["type"],
    { color: string; borderColor: string; iconBg: string; labelColor: string }
> = {
    summary: {
        color: "from-sky-500/10 to-blue-500/10",
        borderColor: "border-sky-500/30",
        iconBg: "bg-sky-500/20",
        labelColor: "text-sky-400",
    },
    requirement: {
        color: "from-cyan-500/10 to-sky-500/10",
        borderColor: "border-cyan-500/30",
        iconBg: "bg-cyan-500/20",
        labelColor: "text-cyan-300",
    },
    anomaly: {
        color: "from-orange-500/10 to-red-500/10",
        borderColor: "border-orange-500/30",
        iconBg: "bg-orange-500/20",
        labelColor: "text-orange-400",
    },
    optimization: {
        color: "from-violet-500/10 to-purple-500/10",
        borderColor: "border-violet-500/30",
        iconBg: "bg-violet-500/20",
        labelColor: "text-violet-400",
    },
    forecast: {
        color: "from-emerald-500/10 to-teal-500/10",
        borderColor: "border-emerald-500/30",
        iconBg: "bg-emerald-500/20",
        labelColor: "text-emerald-400",
    },
    risk: {
        color: "from-red-500/10 to-rose-500/10",
        borderColor: "border-red-500/30",
        iconBg: "bg-red-500/20",
        labelColor: "text-red-400",
    },
};

function styleInsight(item: AIInsightItem): StyledInsight {
    const palette = STYLE_BY_TYPE[item.type] || STYLE_BY_TYPE.summary;
    return { ...item, ...palette };
}

function deriveInsights(results: AuditResult[]): StyledInsight[] {
    const insights: StyledInsight[] = [];

    const totalSpend = results.reduce((s, r) => s + Number(r.currentSpend), 0);
    const totalSavings = results.reduce((s, r) => s + Number(r.savings), 0);
    const projectedMonthly = Math.max(0, totalSpend - totalSavings);
    const savingsPct = totalSpend > 0 ? Math.round((totalSavings / totalSpend) * 100) : 0;

    const topTool = [...results].sort((a, b) => Number(b.currentSpend) - Number(a.currentSpend))[0];
    const topPct =
        topTool && totalSpend > 0
            ? Math.round((Number(topTool.currentSpend) / totalSpend) * 100)
            : 0;

    insights.push(
        styleInsight({
            id: "summary",
            type: "summary",
            icon: "📊",
            label: "Spending Summary",
            headline: `Your AI stack costs $${totalSpend}/mo across ${results.length} tool${results.length !== 1 ? "s" : ""}.`,
            detail: topTool
                ? `${topTool.tool} is your largest expense at $${topTool.currentSpend}/mo, accounting for ${topPct}% of total AI spend.`
                : "No tool data available.",
        })
    );

    const anomalyTool = results.find((r) => r.severity === "high");
    insights.push(
        styleInsight({
            id: "anomaly",
            type: "anomaly",
            icon: "⚠️",
            label: "Cost Anomaly Detected",
            headline: anomalyTool
                ? `${anomalyTool.tool} spend is unusually high for its plan tier.`
                : "No critical anomalies detected in your stack.",
            detail: anomalyTool
                ? `${anomalyTool.reason} Switch to ${anomalyTool.recommendedPlan} to recover $${anomalyTool.savings}/mo.`
                : "All tools appear reasonably aligned with their usage tier.",
        })
    );

    const optimizableTool = results.find((r) => Number(r.savings) > 0);
    insights.push(
        styleInsight({
            id: "optimization",
            type: "optimization",
            icon: "🧠",
            label: "Smart Optimization",
            headline: optimizableTool
                ? `Optimizing ${optimizableTool.tool} to ${optimizableTool.recommendedPlan} cuts spend by ${savingsPct}%.`
                : "Your stack is already lean with minimal overlap.",
            detail: optimizableTool
                ? "Routing routine tasks to lighter models frees budget for high-complexity workflows."
                : "Continue monitoring seat utilization as your team scales.",
        })
    );

    const projectedAnnual = projectedMonthly * 12;
    const currentAnnual = totalSpend * 12;
    const annualSaved = currentAnnual - projectedAnnual;
    insights.push(
        styleInsight({
            id: "forecast",
            type: "forecast",
            icon: "📈",
            label: "12-Month Forecast",
            headline: `Projected monthly spend after optimization: $${projectedMonthly}.`,
            detail: `Annual spend drops from $${currentAnnual.toLocaleString()} to $${projectedAnnual.toLocaleString()}, saving $${annualSaved.toLocaleString()}/yr.`,
        })
    );

    const redundantTools = results.filter(
        (r) =>
            r.recommendedPlan.toLowerCase().includes("cancel") ||
            r.recommendedPlan.toLowerCase().includes("consolidate")
    );
    insights.push(
        styleInsight({
            id: "risk",
            type: "risk",
            icon: "🚨",
            label: "Risk Alert",
            headline:
                redundantTools.length > 0
                    ? `${redundantTools.length} redundant subscription${redundantTools.length > 1 ? "s" : ""} active.`
                    : "No critical subscription sprawl detected.",
            detail:
                redundantTools.length > 0
                    ? `${redundantTools.map((r) => r.tool).join(", ")} flagged for consolidation, wasting $${redundantTools.reduce((s, r) => s + Number(r.savings), 0)}/mo.`
                    : `Set a monthly budget alert at $${totalSpend} to catch unexpected overages early.`,
        })
    );

    return insights;
}

export function AIInsightsPanel({ results, aiInsights }: Props) {
    const insights = useMemo<StyledInsight[]>(() => {
        return aiInsights && aiInsights.length > 0
            ? aiInsights.map(styleInsight)
            : deriveInsights(results);
    }, [results, aiInsights]);

    const [visible, setVisible] = useState<string[]>([]);

    useEffect(() => {
        const resetTimer = setTimeout(() => setVisible([]), 0);
        const timers = insights.map((ins, i) =>
            setTimeout(() => {
                setVisible((prev) => (prev.includes(ins.id) ? prev : [...prev, ins.id]));
            }, (i + 1) * 110)
        );

        return () => {
            clearTimeout(resetTimer);
            timers.forEach(clearTimeout);
        };
    }, [insights]);

    return (
        <div className="mt-10 mb-4">
            <div className="mb-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-gradient-to-r from-sky-500/40 to-transparent" />
                <div className="flex items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/5 px-4 py-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />
                    <span className="text-[10px] font-black uppercase tracking-[0.25em] text-sky-400">
                        AI-Generated Insights
                    </span>
                </div>
                <div className="h-px flex-1 bg-gradient-to-l from-sky-500/40 to-transparent" />
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {insights.map((ins, i) => (
                    <div
                        key={ins.id}
                        className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 transition-all duration-500 ${ins.color} ${ins.borderColor} ${
                            visible.includes(ins.id)
                                ? "opacity-100 translate-y-0"
                                : "opacity-0 translate-y-4"
                        }`}
                        style={{ transitionDelay: `${i * 50}ms` }}
                    >
                        <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white opacity-20 blur-2xl" />
                        <div className="relative z-10">
                            <div className="mb-3 flex items-center gap-2">
                                <div className={`flex h-8 w-8 items-center justify-center rounded-xl text-base ${ins.iconBg}`}>
                                    {ins.icon}
                                </div>
                                <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${ins.labelColor}`}>
                                    {ins.label}
                                </span>
                            </div>
                            <p className="mb-2 text-sm font-bold leading-snug text-white">
                                {ins.headline}
                            </p>
                            <p className="text-xs leading-relaxed text-white/60">
                                {ins.detail}
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
