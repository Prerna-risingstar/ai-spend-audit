"use client";

import { useState } from "react";
import { AuditResult, UserRequirements } from "@/types/audit";

type Props = {
    userStack: AuditResult[];
    requirements?: UserRequirements;
    teamSize?: number;
    useCase?: string;
    sessionGeminiKey?: string;
};

type RecommendationData = {
    recommendedTool: string;
    reasoning: string;
    proTip: string;
    estimatedMonthlyCost?: string;
    poweredBy?: string;
};

const QUICK_PROMPTS = [
    "Which tool in my stack can I cancel safely?",
    "How do I hit my budget without losing quality?",
    "Which model fits our compliance requirements?",
];

export function TaskAdvisor({
    userStack,
    requirements,
    teamSize,
    useCase,
    sessionGeminiKey,
}: Props) {
    const [task, setTask] = useState("");
    const [loading, setLoading] = useState(false);
    const [recommendation, setRecommendation] = useState<RecommendationData | null>(null);

    const submitQuestion = async (questionText: string) => {
        if (!questionText.trim() || loading) return;

        setLoading(true);
        try {
            const res = await fetch("/api/recommend-tool", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    task: questionText,
                    userStack,
                    requirements,
                    teamSize,
                    useCase,
                    ...(sessionGeminiKey ? { geminiApiKey: sessionGeminiKey } : {}),
                }),
            });
            const data = await res.json();
            setRecommendation(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleAsk = async (e: React.FormEvent) => {
        e.preventDefault();
        await submitQuestion(task);
    };

    return (
        <div className="mt-12 overflow-hidden rounded-3xl border border-sky-500/20 bg-blue-900/20 p-8 backdrop-blur-xl">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500 text-2xl">
                        🪄
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-white">
                            Gemini AI Task & Stack Advisor
                        </h3>
                        <p className="text-sm text-sky-300/70">
                            Ask follow-up questions tailored to your audit stack & requirements
                        </p>
                    </div>
                </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((q) => (
                    <button
                        key={q}
                        type="button"
                        onClick={() => {
                            setTask(q);
                            submitQuestion(q);
                        }}
                        className="rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs text-sky-200 hover:border-sky-400/40 hover:bg-sky-500/10 transition-all"
                    >
                        {q}
                    </button>
                ))}
            </div>

            <form onSubmit={handleAsk} className="relative mb-6">
                <input
                    type="text"
                    placeholder="e.g. 'I need to refactor a large React codebase with SOC2 privacy'"
                    className="w-full rounded-2xl border border-white/10 bg-black/50 px-6 py-4 pr-32 text-white outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    value={task}
                    onChange={(e) => setTask(e.target.value)}
                    disabled={loading}
                />
                <button
                    type="submit"
                    disabled={loading || !task.trim()}
                    className="absolute right-2 top-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-bold text-white transition-all hover:bg-sky-400 disabled:opacity-50"
                >
                    {loading ? "Analyzing..." : "Ask Gemini"}
                </button>
            </form>

            {recommendation && (
                <div className="animate-in fade-in slide-in-from-top-4 duration-500 rounded-2xl border border-white/10 bg-white/5 p-6">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-widest text-sky-400">
                            Recommended Action / Tool
                        </span>
                        <div className="flex items-center gap-2">
                            {recommendation.estimatedMonthlyCost && (
                                <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] font-bold text-white">
                                    {recommendation.estimatedMonthlyCost}
                                </span>
                            )}
                            <span className="rounded-full bg-green-500/20 px-3 py-1 text-[10px] font-bold uppercase text-green-400">
                                {recommendation.poweredBy === "gemini" ? "Gemini AI" : "Best Match"}
                            </span>
                        </div>
                    </div>

                    <h4 className="mb-3 text-2xl font-black text-white">
                        {recommendation.recommendedTool}
                    </h4>
                    <p className="mb-6 leading-relaxed text-zinc-200">
                        {recommendation.reasoning}
                    </p>

                    <div className="rounded-xl border border-sky-500/20 bg-sky-500/10 p-4">
                        <span className="mb-1 block text-[10px] font-bold uppercase text-sky-400">
                            Pro Tip
                        </span>
                        <p className="text-sm italic text-sky-200">
                            &ldquo;{recommendation.proTip}&rdquo;
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
