"use client";

import { useState } from "react";
import { useFormStore } from "@/store/formStore";

type ChatMessage = {
    role: "user" | "ai";
    content: string;
    recommendation?: {
        recommendedTool: string;
        reasoning: string;
        proTip: string;
        estimatedMonthlyCost?: string;
        poweredBy?: string;
    };
};

const STARTER_QUESTIONS = [
    "Should I keep Cursor or GitHub Copilot?",
    "Best stack under $150/mo for coding & research?",
    "Which AI tool handles SOC2 privacy best?",
];

export function InteractiveConcierge() {
    const { toolEntries, teamSize, useCase, requirements } = useFormStore();
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            role: "ai",
            content:
                "I'm your Credex Gemini AI Concierge. I automatically read your entered stack & requirements—ask me which tool fits a task, or how to consolidate subscriptions.",
        },
    ]);

    const sendQuestion = async (userMessage: string) => {
        if (!userMessage.trim() || loading) return;

        setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
        setQuery("");
        setLoading(true);

        const sessionKey =
            typeof window !== "undefined"
                ? sessionStorage.getItem("credex_session_gemini_key") || undefined
                : undefined;

        const userStack = toolEntries.map((t) => ({
            tool:
                t.tool === "Custom / Other" && t.customToolName?.trim()
                    ? t.customToolName.trim()
                    : t.tool,
            plan: t.plan,
            monthlySpend: Number(t.monthlySpend) || 0,
            seats: Number(t.seats) || 1,
        }));

        try {
            const res = await fetch("/api/recommend-tool", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    task: userMessage,
                    userStack,
                    requirements,
                    teamSize,
                    useCase,
                    ...(sessionKey ? { geminiApiKey: sessionKey } : {}),
                }),
            });
            const data = await res.json();

            if (data.error) throw new Error(data.error);

            setMessages((prev) => [
                ...prev,
                {
                    role: "ai",
                    content: data.isConversational
                        ? data.reasoning
                        : `Recommendation: ${data.recommendedTool}`,
                    recommendation: data.isConversational ? undefined : data,
                },
            ]);
        } catch (err) {
            console.error(err);
            setMessages((prev) => [
                ...prev,
                {
                    role: "ai",
                    content:
                        "I'm having trouble reaching the Gemini AI service right now. Please try again in a moment.",
                },
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleAsk = async (e: React.FormEvent) => {
        e.preventDefault();
        await sendQuestion(query.trim());
    };

    return (
        <div className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-blue-950/60 p-8 shadow-2xl backdrop-blur-2xl">
            <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500 text-2xl shadow-lg">
                        🪄
                    </div>
                    <div>
                        <h4 className="text-base font-bold text-white">
                            Gemini AI Stack Concierge
                        </h4>
                        <p className="text-xs text-sky-300/70">
                            Synced with {toolEntries.length} tool{toolEntries.length === 1 ? "" : "s"} & your requirements
                        </p>
                    </div>
                </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
                {STARTER_QUESTIONS.map((q) => (
                    <button
                        key={q}
                        type="button"
                        onClick={() => sendQuestion(q)}
                        className="rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20 transition-all"
                    >
                        {q}
                    </button>
                ))}
            </div>

            <div className="mb-6 h-[280px] space-y-5 overflow-y-auto pr-2">
                {messages.map((msg, i) => (
                    <div
                        key={i}
                        className={`flex gap-3 ${msg.role === "ai" ? "flex-row-reverse" : ""}`}
                    >
                        <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                msg.role === "ai"
                                    ? "bg-sky-500 text-white"
                                    : "bg-white/10 text-white"
                            }`}
                        >
                            {msg.role === "ai" ? "AI" : "U"}
                        </div>
                        <div
                            className={`max-w-[85%] rounded-2xl p-4 text-sm ${
                                msg.role === "ai"
                                    ? "rounded-tr-none border border-sky-500/20 bg-sky-500/10 text-white"
                                    : "rounded-tl-none border border-white/5 bg-white/5 text-sky-100/80"
                            }`}
                        >
                            <div className="whitespace-pre-wrap font-semibold">{msg.content}</div>
                            {msg.recommendation && (
                                <div className="mt-3 space-y-3 border-t border-sky-500/20 pt-3">
                                    <p className="text-xs leading-relaxed text-sky-100/80">
                                        {msg.recommendation.reasoning}
                                    </p>
                                    <div className="rounded-lg border border-sky-500/20 bg-sky-500/10 p-3">
                                        <span className="mb-1 block text-[10px] font-bold uppercase text-sky-400">
                                            Pro Tip
                                        </span>
                                        <p className="text-xs text-sky-200">
                                            {msg.recommendation.proTip}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
                {loading && (
                    <div className="flex flex-row-reverse gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-500 text-xs font-bold animate-pulse">
                            AI
                        </div>
                        <div className="flex gap-1 rounded-2xl rounded-tr-none border border-sky-500/20 bg-sky-500/10 p-4">
                            <div className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" />
                            <div className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:0.2s]" />
                            <div className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:0.4s]" />
                        </div>
                    </div>
                )}
            </div>

            <form onSubmit={handleAsk} className="border-t border-white/5 pt-4">
                <div className="relative">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Ask Gemini about your AI stack, budget, or tool choices..."
                        className="h-14 w-full rounded-2xl border border-white/10 bg-black/40 px-5 pr-24 text-sm text-white outline-none transition-all placeholder:text-zinc-500 focus:border-sky-500/50"
                        disabled={loading}
                    />
                    <button
                        type="submit"
                        disabled={loading || !query.trim()}
                        className="absolute right-2 top-2 h-10 rounded-xl bg-sky-500 px-4 text-xs font-bold text-white transition-all hover:bg-sky-400 disabled:opacity-50"
                    >
                        Send
                    </button>
                </div>
            </form>
        </div>
    );
}
