"use client";

import {
    AuditReportResponse,
    AuditResult,
    UserRequirements,
} from "@/types/audit";
import { useState, useEffect } from "react";
import { DashboardAnalysis } from "./dashboard-analysis";
import { TaskAdvisor } from "./task-advisor";
import { AIInsightsPanel } from "./ai-insights-panel";

type Props = {
    results: AuditResult[];
    report?: AuditReportResponse;
    requirements?: UserRequirements;
    teamSize?: number;
    useCase?: string;
    sessionGeminiKey?: string;
};

export function Results({
    results,
    report,
    requirements,
    teamSize,
    useCase,
    sessionGeminiKey,
}: Props) {
    const [email, setEmail] = useState("");
    const [company, setCompany] = useState("");
    const [role, setRole] = useState("");
    const [shareId, setShareId] = useState<string | null>(null);
    const [submitted, setSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [fetchedSummary, setFetchedSummary] = useState<string | null>(null);
    const [loadingSummary, setLoadingSummary] = useState(!report?.executiveSummary);
    const [copiedMarkdown, setCopiedMarkdown] = useState(false);
    const summary = report?.executiveSummary ?? fetchedSummary;

    const totalCurrentSpend = results.reduce(
        (sum, item) => sum + Number(item.currentSpend || 0),
        0
    );
    const totalSavings = results.reduce((sum, item) => sum + Number(item.savings || 0), 0);
    const optimizedSpend = Math.max(0, totalCurrentSpend - totalSavings);
    const annualSavings = totalSavings * 12;

    useEffect(() => {
        if (report?.executiveSummary) {
            return;
        }

        let cancelled = false;
        async function fetchSummary() {
            try {
                const res = await fetch("/api/generate-summary", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        auditResults: results,
                        totalSavings,
                        annualSavings,
                        requirements,
                        ...(sessionGeminiKey ? { geminiApiKey: sessionGeminiKey } : {}),
                    }),
                });
                const data = await res.json();
                if (!cancelled) setFetchedSummary(data.summary);
            } catch (err) {
                console.error(err);
                if (!cancelled) {
                    setFetchedSummary(
                        "Based on your data, we've identified clear areas for optimization. Review the line-item breakdown below to capture your savings."
                    );
                }
            } finally {
                if (!cancelled) setLoadingSummary(false);
            }
        }
        fetchSummary();
        return () => {
            cancelled = true;
        };
    }, [results, totalSavings, annualSavings, report, requirements, sessionGeminiKey]);

    const handleCopyMarkdown = () => {
        const lines = [
            `# Credex AI Spend Audit Report`,
            `- **Current Monthly Spend:** $${totalCurrentSpend}/mo`,
            `- **Identified Monthly Savings:** $${totalSavings}/mo ($${annualSavings}/yr)`,
            `- **Optimized Monthly Spend:** $${optimizedSpend}/mo`,
            requirements?.monthlyBudget
                ? `- **Target Monthly Budget:** $${requirements.monthlyBudget}/mo`
                : "",
            ``,
            `## Executive Summary`,
            summary || "",
            ``,
            `## Tool-by-Tool Recommendations`,
            ...results.map(
                (r) =>
                    `- **${r.tool}** ($${r.currentSpend}/mo, ${r.originalPlan}) -> **${r.recommendedPlan}** (Save $${r.savings}/mo): ${r.reason}`
            ),
        ].filter(Boolean);

        navigator.clipboard.writeText(lines.join("\n"));
        setCopiedMarkdown(true);
        setTimeout(() => setCopiedMarkdown(false), 2000);
    };

    const handleEmailSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setSubmitError(null);

        try {
            const res = await fetch("/api/save-audit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email,
                    company,
                    role,
                    results,
                    totalSavings,
                    annualSavings,
                }),
            });

            const contentType = res.headers.get("content-type");
            if (!res.ok) {
                let errorMessage = "Failed to save audit";
                if (contentType && contentType.includes("application/json")) {
                    const errorData = await res.json();
                    errorMessage = errorData.error || errorMessage;
                }
                throw new Error(errorMessage);
            }

            const data = await res.json();
            setShareId(data.shareId);
            setSubmitted(true);
        } catch (err: unknown) {
            console.error("Submission error:", err);
            setSubmitError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const targetBudget = requirements?.monthlyBudget ?? null;
    const budgetMet = targetBudget !== null ? optimizedSpend <= targetBudget : null;
    const blueprintTotal =
        report?.recommendedStack?.reduce(
            (s, item) => s + Number(item.estimatedMonthlyCost || 0),
            0
        ) ?? 0;

    return (
        <div className="mt-16 w-full max-w-5xl animate-in fade-in slide-in-from-bottom-4 duration-700 text-left">
            <div className="relative overflow-hidden rounded-3xl border border-white/5 bg-blue-950/80 p-8 shadow-2xl backdrop-blur-xl md:p-12">
                <div className="absolute right-0 top-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />

                {/* Engine Badge + Savings Header */}
                <div className="relative z-10 mb-10 flex flex-col items-center text-center">
                    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-4 py-1.5">
                        <span
                            className={`h-2 w-2 rounded-full ${
                                report?.poweredBy === "gemini"
                                    ? "bg-emerald-400 animate-pulse"
                                    : "bg-sky-400"
                            }`}
                        />
                        <span className="text-[11px] font-bold uppercase tracking-widest text-sky-300">
                            {report?.poweredBy === "gemini"
                                ? `Analyzed by Gemini AI (${report.modelUsed || "gemini"})`
                                : "Requirements-Aware Audit Report"}
                        </span>
                    </div>

                    <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-sky-300/60">
                        Your Potential Savings
                    </p>
                    <h2 className="text-6xl font-black text-white">${totalSavings}</h2>
                    <p className="mb-6 text-sm font-medium text-sky-400">
                        Identified Monthly Leaks (${annualSavings.toLocaleString()}/yr)
                    </p>

                    <div className="print:hidden flex flex-wrap justify-center gap-3">
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-5 py-2.5 text-xs font-bold text-white transition-all hover:bg-white/20"
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                                />
                            </svg>
                            Download Full PDF Report
                        </button>
                        <button
                            type="button"
                            onClick={handleCopyMarkdown}
                            className="inline-flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-5 py-2.5 text-xs font-bold text-sky-300 transition-all hover:bg-sky-500/20"
                        >
                            {copiedMarkdown ? "✓ Copied Summary!" : "Copy Markdown Report"}
                        </button>
                    </div>
                </div>

                {/* User Requirements Alignment & Budget Card */}
                {(requirements || report?.requirementSummary) && (
                    <div className="relative z-10 mb-8 rounded-2xl border border-sky-500/20 bg-sky-500/5 p-6">
                        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                            <div>
                                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-sky-400">
                                    Tailored to Your Requirements
                                </p>
                                <p className="mt-1 text-sm text-white/90">
                                    {report?.requirementSummary ||
                                        "Audit customized to your stated priorities, capabilities, and constraints."}
                                </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-3">
                                {report?.requirementAlignmentScore !== undefined && (
                                    <div className="rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-center">
                                        <span className="block text-[10px] uppercase text-sky-300/70">
                                            Req. Fit Score
                                        </span>
                                        <span className="text-lg font-black text-white">
                                            {report.requirementAlignmentScore}/100
                                        </span>
                                    </div>
                                )}
                                {targetBudget !== null && targetBudget > 0 && (
                                    <div
                                        className={`rounded-xl border px-4 py-2 text-center ${
                                            budgetMet
                                                ? "border-emerald-500/40 bg-emerald-500/15"
                                                : "border-amber-500/40 bg-amber-500/15"
                                        }`}
                                    >
                                        <span className="block text-[10px] uppercase text-white/70">
                                            Budget (${targetBudget}/mo)
                                        </span>
                                        <span className="text-sm font-black text-white">
                                            {budgetMet
                                                ? `On Target ($${optimizedSpend})`
                                                : `+$${optimizedSpend - targetBudget} Over`}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {requirements && (
                            <div className="mt-4 flex flex-wrap gap-2">
                                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-sky-200">
                                    Priority: {requirements.priority.toUpperCase()}
                                </span>
                                {requirements.complianceNeeds.map((c) => (
                                    <span
                                        key={c}
                                        className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-300"
                                    >
                                        {c}
                                    </span>
                                ))}
                                {requirements.requiredCapabilities.map((cap) => (
                                    <span
                                        key={cap}
                                        className="rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-[11px] text-sky-200"
                                    >
                                        {cap}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Executive Summary */}
                <div className="relative z-10 mb-12 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                    <div className="mb-3 flex items-center gap-3">
                        <img
                            src="/ai-mascot-original.png"
                            alt="AI Mascot"
                            className="h-8 w-8 rounded-full border border-white/20 object-contain"
                        />
                        <h3 className="text-sm font-semibold uppercase tracking-widest text-sky-300">
                            AI Executive Summary
                        </h3>
                    </div>
                    {loadingSummary ? (
                        <div className="animate-pulse space-y-3">
                            <div className="h-4 w-full rounded bg-white/5" />
                            <div className="h-4 w-5/6 rounded bg-white/5" />
                            <div className="h-4 w-4/6 rounded bg-white/5" />
                        </div>
                    ) : (
                        <p className="font-serif text-lg leading-relaxed text-sky-100/90">
                            {summary}
                        </p>
                    )}
                </div>

                {/* Gemini Blueprint: Recommended Optimal Stack */}
                {report?.recommendedStack && report.recommendedStack.length > 0 && (
                    <div className="relative z-10 mb-12 rounded-3xl border border-emerald-500/25 bg-emerald-500/[0.04] p-8">
                        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-emerald-400">
                                    Gemini Optimal Blueprint
                                </p>
                                <h3 className="mt-1 text-2xl font-black text-white">
                                    Recommended Stack for Your Requirements
                                </h3>
                            </div>
                            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-3 text-right">
                                <span className="block text-[10px] font-bold uppercase text-emerald-300">
                                    Est. Blueprint Total
                                </span>
                                <span className="text-2xl font-black text-white">
                                    ${blueprintTotal}/mo
                                </span>
                            </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                            {report.recommendedStack.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="rounded-2xl border border-white/10 bg-black/30 p-5"
                                >
                                    <div className="mb-2 flex items-center justify-between">
                                        <div>
                                            <h4 className="text-base font-bold text-white">
                                                {item.tool}
                                            </h4>
                                            <span className="text-xs font-medium text-emerald-300">
                                                {item.tier}
                                            </span>
                                        </div>
                                        <span className="rounded-lg bg-white/10 px-3 py-1 text-sm font-black text-white">
                                            ${item.estimatedMonthlyCost}/mo
                                        </span>
                                    </div>
                                    <p className="mb-3 text-xs leading-relaxed text-sky-100/70">
                                        {item.rationale}
                                    </p>
                                    {item.coversCapabilities.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {item.coversCapabilities.map((cap) => (
                                                <span
                                                    key={cap}
                                                    className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-sky-200"
                                                >
                                                    {cap}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* AI Insights Panel */}
                <AIInsightsPanel results={results} aiInsights={report?.insights} />

                {/* Dashboard Analysis Section */}
                <div className="mt-10">
                    <DashboardAnalysis results={results} teamSize={teamSize} />
                </div>

                {/* Competitor Comparison Table */}
                <div className="mb-16 mt-16 overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.02]">
                    <div className="border-b border-white/10 p-8">
                        <h3 className="text-lg font-bold text-white">Tool-by-Tool Audit Matrix</h3>
                        <p className="mt-1 text-sm text-sky-100/60">
                            Actionable plan mapping across every tool in your stack.
                        </p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-white/5 text-[10px] font-black uppercase tracking-widest text-sky-400">
                                <tr>
                                    <th className="px-8 py-4">Tool</th>
                                    <th className="px-8 py-4">Action</th>
                                    <th className="px-8 py-4">Recommendation</th>
                                    <th className="px-8 py-4">Monthly Saving</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {results.map((item, i) => (
                                    <tr key={i} className="transition-colors hover:bg-white/[0.02]">
                                        <td className="px-8 py-6 font-bold text-white">
                                            {item.tool}
                                            <span className="block text-[11px] font-normal text-sky-200/50">
                                                {item.originalPlan} · {item.seats} seat{item.seats === 1 ? "" : "s"}
                                            </span>
                                        </td>
                                        <td className="px-8 py-6 uppercase text-xs font-bold text-sky-200/70">
                                            {item.actionType || (item.savings > 0 ? "optimize" : "keep")}
                                        </td>
                                        <td className="px-8 py-6">
                                            <span
                                                className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                                                    item.savings > 0
                                                        ? "border-sky-500/20 bg-sky-500/10 text-sky-400"
                                                        : "border-green-500/20 bg-green-500/10 text-green-400"
                                                }`}
                                            >
                                                {item.recommendedPlan}
                                            </span>
                                        </td>
                                        <td className="px-8 py-6 font-black text-white">
                                            {item.savings > 0 ? `$${item.savings}` : "$0"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Detailed Tool Cards */}
                <div className="grid gap-6 md:grid-cols-2">
                    {results.map((result, index) => (
                        <div
                            key={index}
                            className="relative flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-all hover:border-sky-500/40 hover:bg-white/[0.05]"
                        >
                            <div>
                                <div className="mb-4 flex items-start justify-between gap-3">
                                    <div>
                                        <h3 className="text-xl font-bold text-white">{result.tool}</h3>
                                        {result.requirementFit && (
                                            <p className="mt-0.5 text-[11px] text-sky-300/70">
                                                {result.requirementFit}
                                            </p>
                                        )}
                                    </div>
                                    {result.savings > 0 ? (
                                        <span className="inline-flex shrink-0 items-center rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1 text-xs font-semibold text-green-400">
                                            Save ${result.savings}/mo
                                        </span>
                                    ) : (
                                        <span className="inline-flex shrink-0 items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-sky-300/60">
                                            Optimized
                                        </span>
                                    )}
                                </div>

                                <div className="mb-4 flex flex-col gap-2 rounded-xl bg-black/40 p-4 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-sky-300/50">Current Spend</span>
                                        <span className="font-medium text-white/80">
                                            ${result.currentSpend}/mo ({result.originalPlan})
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-sky-300/50">Recommended</span>
                                        <span className="font-medium text-white">
                                            {result.recommendedPlan}
                                        </span>
                                    </div>
                                    {result.matchScore !== undefined && (
                                        <div className="flex justify-between">
                                            <span className="text-sky-300/50">Requirement Fit</span>
                                            <span className="font-bold text-sky-300">
                                                {result.matchScore}%
                                            </span>
                                        </div>
                                    )}
                                </div>
                                <p className="text-sm leading-relaxed text-sky-100/70">
                                    {result.reason}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Interactive Task & Stack Advisor (Now Active!) */}
                <TaskAdvisor
                    userStack={results}
                    requirements={requirements}
                    teamSize={teamSize}
                    useCase={useCase}
                    sessionGeminiKey={sessionGeminiKey}
                />

                {/* Interactive Savings Roadmap Checklist */}
                {(report?.migrationPlan?.length || results.some((r) => r.savings > 0)) && (
                    <div className="relative mt-12 overflow-hidden rounded-[2.5rem] border border-sky-500/30 bg-sky-500/5 p-10">
                        <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-transparent via-sky-500 to-transparent opacity-50" />
                        <div className="relative z-10">
                            <div className="mb-8">
                                <h3 className="mb-2 text-2xl font-black text-white">
                                    Your 30-Day Savings Roadmap
                                </h3>
                                <p className="text-sm text-sky-100/60">
                                    Prioritized steps to capture your identified savings safely.
                                </p>
                            </div>

                            <div className="space-y-4">
                                {(report?.migrationPlan && report.migrationPlan.length > 0
                                    ? report.migrationPlan
                                    : results
                                          .filter((r) => r.savings > 0)
                                          .map((item, i) => ({
                                              step: i + 1,
                                              title: `Move ${item.tool} to ${item.recommendedPlan}`,
                                              impactMonthly: item.savings,
                                              effort: "low" as const,
                                              description: item.reason,
                                          }))
                                ).map((step, i) => (
                                    <div
                                        key={i}
                                        className="group flex cursor-pointer items-start gap-6 rounded-2xl border border-white/5 bg-white/[0.02] p-6 transition-all hover:bg-white/[0.04]"
                                        onClick={(e) => {
                                            const cb = e.currentTarget.querySelector("input");
                                            if (cb) cb.checked = !cb.checked;
                                        }}
                                    >
                                        <div className="relative mt-1 flex items-center justify-center">
                                            <input
                                                type="checkbox"
                                                className="peer h-6 w-6 cursor-pointer appearance-none rounded-lg border-2 border-white/20 bg-transparent transition-all checked:border-sky-500 checked:bg-sky-500"
                                            />
                                            <svg
                                                className="pointer-events-none absolute h-4 w-4 text-white opacity-0 transition-opacity peer-checked:opacity-100"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                                strokeWidth="4"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M5 13l4 4L19 7"
                                                />
                                            </svg>
                                        </div>
                                        <div className="flex-1">
                                            <div className="mb-1 flex flex-wrap items-center gap-2">
                                                <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-500">
                                                    Step 0{step.step}
                                                </p>
                                                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] uppercase text-white/60">
                                                    {step.effort} effort
                                                </span>
                                            </div>
                                            <h4 className="font-bold text-white transition-colors group-hover:text-sky-400">
                                                {step.title}
                                            </h4>
                                            <p className="mt-1 text-xs text-sky-100/60">
                                                {step.description}
                                            </p>
                                            <p className="mt-2 text-sm text-sky-100/50">
                                                Estimated Monthly Recovery:{" "}
                                                <span className="font-bold text-green-400">
                                                    ${step.impactMonthly}
                                                </span>
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Lead Capture Section */}
                <div className="relative mt-16 overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-10 text-center">
                    <div className="absolute right-0 top-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-sky-500/5 blur-3xl" />

                    {!submitted ? (
                        <div className="relative z-10 mx-auto max-w-2xl">
                            <h3 className="mb-4 text-3xl font-black text-white">
                                Lock in these savings
                            </h3>
                            <p className="mb-10 leading-relaxed text-sky-100/60">
                                Enter your details to receive the full audit report via email and generate a unique shareable link for your team.
                            </p>

                            <form onSubmit={handleEmailSubmit} className="space-y-4">
                                <div className="grid gap-4 md:grid-cols-2">
                                    <input
                                        type="text"
                                        placeholder="Company Name"
                                        required
                                        value={company}
                                        onChange={(e) => setCompany(e.target.value)}
                                        className="w-full rounded-2xl border border-white/10 bg-black/40 px-6 py-4 text-white placeholder-white/20 outline-none transition-all focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Your Role"
                                        required
                                        value={role}
                                        onChange={(e) => setRole(e.target.value)}
                                        className="w-full rounded-2xl border border-white/10 bg-black/40 px-6 py-4 text-white placeholder-white/20 outline-none transition-all focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                                    />
                                </div>
                                <input
                                    type="email"
                                    placeholder="work@company.com"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-6 py-4 text-white placeholder-white/20 outline-none transition-all focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                                />
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="w-full rounded-2xl bg-sky-500 px-8 py-4 text-lg font-black text-white shadow-xl shadow-sky-500/20 transition-all hover:bg-sky-400 disabled:opacity-50"
                                >
                                    {isSubmitting
                                        ? "Generating Report..."
                                        : "Get Full Report & Shareable Link"}
                                </button>
                                {submitError && (
                                    <p className="mt-4 text-sm font-bold text-red-400">
                                        {submitError}
                                    </p>
                                )}
                            </form>
                        </div>
                    ) : (
                        <div className="animate-in zoom-in-95 relative z-10 mx-auto max-w-2xl py-10 duration-500">
                            <div className="mb-8 flex justify-center">
                                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-green-500/40 bg-green-500/20 text-4xl">
                                    ✅
                                </div>
                            </div>
                            <h3 className="mb-4 text-3xl font-black text-white">
                                Audit Successfully Saved!
                            </h3>
                            <p className="mb-8 leading-relaxed text-sky-100/60">
                                We&apos;ve sent the report to <strong>{email}</strong>. Use the link below to share this audit with your team.
                            </p>

                            <div className="group relative mb-12">
                                <input
                                    readOnly
                                    value={`${typeof window !== "undefined" ? window.location.origin : ""}/audit/${shareId}`}
                                    className="w-full rounded-2xl border border-sky-500/30 bg-sky-500/10 px-6 py-4 font-mono text-sm text-sky-300 outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={() => {
                                        const url = `${window.location.origin}/audit/${shareId}`;
                                        navigator.clipboard.writeText(url);
                                    }}
                                    className="absolute bottom-2 right-2 top-2 rounded-xl bg-sky-500 px-4 text-xs font-bold text-white transition-all hover:bg-sky-400"
                                >
                                    Copy Link
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div className="relative mt-12 overflow-hidden rounded-2xl border border-sky-500/20 bg-sky-500/5 p-8">
                    <div className="absolute inset-0 bg-gradient-to-r from-sky-500/10 to-blue-600/10 opacity-50" />
                    <div className="relative z-10 text-center">
                        <h3 className="mb-3 text-2xl font-bold text-white">
                            Maximize Your Saving with Credex
                        </h3>
                        <p className="mx-auto mb-8 max-w-2xl text-sky-100/70">
                            Join the hundreds of startups using Credex to re-architect their AI infrastructure for peak efficiency and zero waste.
                        </p>

                        <div className="flex flex-wrap justify-center gap-4">
                            <a
                                href="https://www.linkedin.com/company/credexmarketplace/posts/?feedView=all"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-6 py-3 text-sm font-bold text-white transition-all hover:bg-white/20"
                            >
                                LinkedIn
                            </a>
                            <a
                                href="https://credex.rocks/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/20 transition-all hover:bg-sky-400"
                            >
                                Official Website
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
