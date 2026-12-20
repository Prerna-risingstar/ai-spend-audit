"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import { buildFallbackAuditReport } from "@/lib/audit-engine";
import { Results } from "./results";
import { useFormStore } from "@/store/formStore";
import {
    CAPABILITY_OPTIONS,
    COMPLIANCE_OPTIONS,
    TOOL_CATALOG_OPTIONS,
    USE_CASE_OPTIONS,
} from "@/data/pricing";
import { AuditReportResponse, OptimizationPriority } from "@/types/audit";

const PRIORITY_MODES: {
    id: OptimizationPriority;
    label: string;
    desc: string;
}[] = [
    {
        id: "cost",
        label: "Cost-First",
        desc: "Aggressive consolidation, open-source & free tiers",
    },
    {
        id: "balanced",
        label: "Balanced ROI",
        desc: "Cut overlap & excess seats while keeping velocity",
    },
    {
        id: "performance",
        label: "Performance-First",
        desc: "Keep frontier power, trim only pure duplicates",
    },
];

const emptySubscribe = () => () => {};

export function SpendForm() {
    const isMounted = useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false
    );
    const {
        toolEntries,
        teamSize,
        useCase,
        requirements,
        setTeamSize,
        setUseCase,
        setRequirements,
        setPriority,
        toggleCompliance,
        toggleCapability,
        addTool,
        removeTool,
        updateTool,
        applyPreset,
    } = useFormStore();

    const [report, setReport] = useState<AuditReportResponse | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [serverGeminiReady, setServerGeminiReady] = useState<boolean | null>(null);
    const [sessionGeminiKey, setSessionGeminiKey] = useState("");
    const [showKeyInput, setShowKeyInput] = useState(false);
    const resultsRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fetch("/api/gemini-status")
            .then((r) => r.json())
            .then((d) => {
                setServerGeminiReady(Boolean(d.configured));
                const savedSessionKey =
                    sessionStorage.getItem("credex_session_gemini_key") || "";
                if (savedSessionKey) setSessionGeminiKey(savedSessionKey);
            })
            .catch(() => setServerGeminiReady(false));
    }, []);

    const handleSessionKeyChange = (val: string) => {
        setSessionGeminiKey(val);
        if (val.trim()) {
            sessionStorage.setItem("credex_session_gemini_key", val.trim());
        } else {
            sessionStorage.removeItem("credex_session_gemini_key");
        }
    };

    const handleGenerateAudit = async () => {
        setIsLoading(true);
        setErrorMessage(null);

        const formattedTools = toolEntries.map((entry) => {
            const resolvedName =
                entry.tool === "Custom / Other" && entry.customToolName?.trim()
                    ? entry.customToolName.trim()
                    : entry.tool;
            return {
                tool: resolvedName,
                plan: entry.plan || "Standard",
                monthlySpend: Math.max(0, Number(entry.monthlySpend) || 0),
                seats: Math.max(1, Number(entry.seats) || 1),
            };
        });

        const payload = {
            tools: formattedTools,
            teamSize: Math.max(1, Number(teamSize) || 1),
            useCase,
            requirements,
            ...(sessionGeminiKey.trim() ? { geminiApiKey: sessionGeminiKey.trim() } : {}),
        };

        try {
            const res = await fetch("/api/run-audit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (!res.ok) {
                throw new Error("Failed to run audit");
            }

            const data: AuditReportResponse = await res.json();
            setReport(data);

            setTimeout(() => {
                resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 100);
        } catch (err) {
            console.error("Audit error, falling back locally:", err);
            const fallback = buildFallbackAuditReport({
                tools: formattedTools,
                teamSize: Math.max(1, Number(teamSize) || 1),
                useCase,
                requirements,
            });
            setReport(fallback);
            setErrorMessage("Could not reach audit API; showing local requirements-based analysis.");
        } finally {
            setIsLoading(false);
        }
    };

    if (!isMounted) {
        return <div className="mt-16 w-full max-w-5xl h-[600px] animate-pulse rounded-3xl bg-zinc-900/50" />;
    }

    const geminiActive = Boolean(serverGeminiReady || sessionGeminiKey.trim());

    return (
        <div className="mt-10 w-full max-w-5xl text-left">
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900/40 p-6 shadow-2xl backdrop-blur-xl md:p-10">
                {/* Gemini Connection & Quick Presets Bar */}
                <div className="mb-8 flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-3">
                        <span
                            className={`h-2.5 w-2.5 rounded-full ${
                                geminiActive ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                            }`}
                        />
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-white">
                                {geminiActive
                                    ? "Gemini AI Engine Linked"
                                    : "Local Rules Mode (Link Gemini AI for Deep Custom Analysis)"}
                            </p>
                            <p className="text-xs text-sky-200/60">
                                {geminiActive
                                    ? "Audits, stack blueprints, and concierge advice are powered by Google Gemini."
                                    : "Add GEMINI_API_KEY to .env.local or paste a temporary key for this session."}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setShowKeyInput((v) => !v)}
                            className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/20 transition-all"
                        >
                            {showKeyInput
                                ? "Hide Key Input"
                                : sessionGeminiKey
                                ? "Gemini Key Set (Session)"
                                : "Link Gemini Key"}
                        </button>
                    </div>
                </div>

                {showKeyInput && (
                    <div className="mb-8 rounded-2xl border border-sky-500/30 bg-black/40 p-5 animate-in fade-in duration-300">
                        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-sky-400">
                            Session Gemini API Key (stored only in your browser session)
                        </label>
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <input
                                type="password"
                                value={sessionGeminiKey}
                                onChange={(e) => handleSessionKeyChange(e.target.value)}
                                placeholder="AIza..."
                                className="flex-1 rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-sky-500"
                            />
                            {sessionGeminiKey && (
                                <button
                                    type="button"
                                    onClick={() => handleSessionKeyChange("")}
                                    className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-bold text-red-300 hover:bg-red-500/20"
                                >
                                    Clear Key
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Quick Example Presets */}
                <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-bold uppercase tracking-widest text-sky-300/60">
                        Quick Load Sample Stack & Requirements:
                    </span>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => applyPreset("startup-dev")}
                            className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:border-sky-500/40 hover:bg-sky-500/10 transition-all"
                        >
                            💻 8-Person Dev Team
                        </button>
                        <button
                            type="button"
                            onClick={() => applyPreset("content-team")}
                            className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:border-sky-500/40 hover:bg-sky-500/10 transition-all"
                        >
                            ✍️ Content & Marketing
                        </button>
                        <button
                            type="button"
                            onClick={() => applyPreset("lean-solo")}
                            className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:border-sky-500/40 hover:bg-sky-500/10 transition-all"
                        >
                            🚀 Lean 2-Founder Stack
                        </button>
                    </div>
                </div>

                {/* Section 1: Current AI Stack */}
                <div className="mb-4">
                    <h3 className="text-sm font-black uppercase tracking-[0.2em] text-sky-400">
                        1. Current AI Tools & Spend
                    </h3>
                </div>

                <div className="space-y-5">
                    {toolEntries.map((entry, index) => (
                        <div
                            key={entry.id}
                            className="group relative overflow-hidden rounded-2xl border border-white/5 bg-blue-900/20 p-6 transition-all hover:border-sky-500/30 hover:bg-blue-900/30"
                        >
                            <div className="mb-5 flex items-center justify-between">
                                <h4 className="flex items-center text-lg font-medium text-white">
                                    <span className="mr-3 flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/20 text-xs font-bold text-sky-400">
                                        {index + 1}
                                    </span>
                                    Tool
                                </h4>

                                {toolEntries.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => removeTool(entry.id)}
                                        className="text-sm font-medium text-sky-400 transition-colors hover:text-red-400"
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>

                            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                                <div>
                                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-sky-400">
                                        AI Tool
                                    </label>
                                    <select
                                        value={entry.tool}
                                        onChange={(e) => updateTool(entry.id, "tool", e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                                    >
                                        {TOOL_CATALOG_OPTIONS.map((tool) => (
                                            <option key={tool} value={tool}>
                                                {tool}
                                            </option>
                                        ))}
                                    </select>
                                    {entry.tool === "Custom / Other" && (
                                        <input
                                            type="text"
                                            placeholder="Enter tool name (e.g. Notion AI)"
                                            value={entry.customToolName || ""}
                                            onChange={(e) =>
                                                updateTool(entry.id, "customToolName", e.target.value)
                                            }
                                            className="mt-2 w-full rounded-xl border border-sky-500/30 bg-black/60 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-sky-500"
                                        />
                                    )}
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-sky-400/80">
                                        Current Plan
                                    </label>
                                    <input
                                        placeholder="e.g. Pro, Team, Business"
                                        value={entry.plan}
                                        onChange={(e) => updateTool(entry.id, "plan", e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-sky-400/80">
                                        Monthly Spend ($)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="0"
                                        value={entry.monthlySpend}
                                        onChange={(e) =>
                                            updateTool(entry.id, "monthlySpend", e.target.value)
                                        }
                                        className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-sky-400/80">
                                        Total Seats
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="1"
                                        value={entry.seats}
                                        onChange={(e) => updateTool(entry.id, "seats", e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-6 flex justify-center md:justify-start">
                    <button
                        type="button"
                        onClick={addTool}
                        className="rounded-xl border border-zinc-700 bg-transparent px-5 py-2.5 text-sm font-medium text-white transition-all hover:bg-zinc-800"
                    >
                        + Add Another Tool
                    </button>
                </div>

                <div className="my-10 h-px w-full bg-gradient-to-r from-transparent via-zinc-800 to-transparent" />

                {/* Section 2: Team & User Requirements */}
                <div className="mb-6">
                    <h3 className="text-sm font-black uppercase tracking-[0.2em] text-sky-400">
                        2. Your Requirements & Constraints
                    </h3>
                    <p className="mt-1 text-xs text-zinc-400">
                        Gemini AI tailors savings, compliance checks, and your optimal stack blueprint around these exact requirements.
                    </p>
                </div>

                <div className="grid gap-8 sm:grid-cols-2">
                    {/* Team Size Slider */}
                    <div>
                        <div className="mb-3 flex items-center justify-between">
                            <label className="text-sm font-medium text-white">Team Size</label>
                            <span className="rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1 text-xs font-black text-sky-400">
                                {teamSize || 1} Members
                            </span>
                        </div>
                        <input
                            type="range"
                            min="1"
                            max="250"
                            value={teamSize || "5"}
                            onChange={(e) => setTeamSize(e.target.value)}
                            className="mb-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/10 accent-sky-500"
                        />
                        <div className="flex justify-between px-1 text-[10px] font-bold uppercase tracking-widest text-sky-100/40">
                            <span>1 Member</span>
                            <span>250+ Members</span>
                        </div>
                    </div>

                    {/* Primary Use Case */}
                    <div>
                        <label className="mb-2 block text-sm font-medium text-white">
                            Primary AI Use Case
                        </label>
                        <select
                            value={useCase}
                            onChange={(e) => setUseCase(e.target.value)}
                            className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                        >
                            {USE_CASE_OPTIONS.map((item) => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Target Monthly Budget */}
                    <div>
                        <label className="mb-2 block text-sm font-medium text-white">
                            Target Monthly Budget ($) <span className="text-xs text-zinc-500">(Optional)</span>
                        </label>
                        <input
                            type="number"
                            min="0"
                            placeholder="e.g. 250"
                            value={requirements.monthlyBudget ?? ""}
                            onChange={(e) => {
                                const val = e.target.value;
                                setRequirements({
                                    monthlyBudget: val === "" ? null : Math.max(0, Number(val)),
                                });
                            }}
                            className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                        />
                    </div>

                    {/* Optimization Priority */}
                    <div>
                        <label className="mb-2 block text-sm font-medium text-white">
                            Optimization Priority
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {PRIORITY_MODES.map((mode) => {
                                const active = requirements.priority === mode.id;
                                return (
                                    <button
                                        key={mode.id}
                                        type="button"
                                        onClick={() => setPriority(mode.id)}
                                        title={mode.desc}
                                        className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                                            active
                                                ? "border-sky-400 bg-sky-500/20 text-white shadow-sm"
                                                : "border-white/10 bg-black/40 text-zinc-400 hover:border-white/25 hover:text-white"
                                        }`}
                                    >
                                        <div className="text-xs font-bold">{mode.label}</div>
                                        <div className="mt-0.5 text-[10px] leading-tight opacity-70 line-clamp-2">
                                            {mode.desc}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Must-Have Capabilities */}
                    <div className="sm:col-span-2">
                        <label className="mb-2.5 block text-sm font-medium text-white">
                            Must-Have Capabilities (Protected During Audit)
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {CAPABILITY_OPTIONS.map((cap) => {
                                const selected = requirements.requiredCapabilities.includes(cap);
                                return (
                                    <button
                                        key={cap}
                                        type="button"
                                        onClick={() => toggleCapability(cap)}
                                        className={`rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
                                            selected
                                                ? "border-sky-400 bg-sky-500/20 text-sky-200"
                                                : "border-white/10 bg-black/40 text-zinc-400 hover:border-white/25 hover:text-white"
                                        }`}
                                    >
                                        {selected ? "✓ " : "+ "}
                                        {cap}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Compliance & Privacy Constraints */}
                    <div className="sm:col-span-2">
                        <label className="mb-2.5 block text-sm font-medium text-white">
                            Security & Compliance Requirements
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {COMPLIANCE_OPTIONS.map((item) => {
                                const selected = requirements.complianceNeeds.includes(item);
                                return (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() => toggleCompliance(item)}
                                        className={`rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
                                            selected
                                                ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                                                : "border-white/10 bg-black/40 text-zinc-400 hover:border-white/25 hover:text-white"
                                        }`}
                                    >
                                        {selected ? "✓ " : ""}
                                        {item}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Custom User Notes / Goals */}
                    <div className="sm:col-span-2">
                        <label className="mb-2 block text-sm font-medium text-white">
                            Custom Requirements, Team Context, or Pain Points
                        </label>
                        <textarea
                            rows={3}
                            placeholder="e.g. 'Half of our devs barely touch Copilot, we need SOC2 privacy on codebases, and we want a unified AI setup under $300/mo without slowing down shipping.'"
                            value={requirements.customNotes}
                            onChange={(e) => setRequirements({ customNotes: e.target.value })}
                            className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                        />
                    </div>
                </div>

                {errorMessage && (
                    <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
                        {errorMessage}
                    </div>
                )}

                {/* Form Actions */}
                <div className="mt-10 flex flex-col gap-4">
                    <button
                        type="button"
                        onClick={handleGenerateAudit}
                        disabled={isLoading || toolEntries.length === 0}
                        className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-4 text-center text-lg font-bold text-white shadow-lg transition-all hover:scale-[1.01] hover:from-sky-400 hover:to-blue-500 hover:shadow-sky-500/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                        {isLoading ? (
                            <span className="flex items-center justify-center">
                                <svg
                                    className="mr-3 h-5 w-5 animate-spin text-white"
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                >
                                    <circle
                                        className="opacity-25"
                                        cx="12"
                                        cy="12"
                                        r="10"
                                        stroke="currentColor"
                                        strokeWidth="4"
                                    />
                                    <path
                                        className="opacity-75"
                                        fill="currentColor"
                                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                    />
                                </svg>
                                {geminiActive
                                    ? "Gemini AI Auditing Your Stack & Requirements..."
                                    : "Analyzing Your Stack & Requirements..."}
                            </span>
                        ) : geminiActive ? (
                            "Run Gemini AI Audit Report"
                        ) : (
                            "Generate Free Requirements-Based Audit"
                        )}
                    </button>
                </div>
            </div>

            <div ref={resultsRef} className="scroll-mt-10">
                {report && (
                    <Results
                        results={report.results}
                        report={report}
                        requirements={requirements}
                        teamSize={Math.max(1, Number(teamSize) || 1)}
                        useCase={useCase}
                        sessionGeminiKey={sessionGeminiKey}
                    />
                )}
            </div>
        </div>
    );
}
