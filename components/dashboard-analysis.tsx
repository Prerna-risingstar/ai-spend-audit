"use client";

import { AuditResult } from "@/types/audit";

type Props = {
    results: AuditResult[];
    teamSize?: number;
};

export function DashboardAnalysis({ results, teamSize }: Props) {
    const totalCurrentSpend = results.reduce((sum, item) => sum + Number(item.currentSpend || 0), 0);
    const totalSavings = results.reduce((sum, item) => sum + Number(item.savings || 0), 0);
    const optimizedSpend = Math.max(0, totalCurrentSpend - totalSavings);

    const efficiencyScore =
        totalCurrentSpend > 0
            ? Math.max(0, Math.min(100, Math.round(((totalCurrentSpend - totalSavings) / totalCurrentSpend) * 100)))
            : 100;

    const savingsPercentage =
        totalCurrentSpend > 0 ? Math.round((totalSavings / totalCurrentSpend) * 100) : 0;

    const optimizedWidthPct =
        totalCurrentSpend > 0 ? Math.max(0, Math.min(100, (optimizedSpend / totalCurrentSpend) * 100)) : 100;

    const topSavingsTool = [...results].sort((a, b) => Number(b.savings) - Number(a.savings))[0];

    const forecastData = Array.from({ length: 12 }, (_, i) => ({
        month: i + 1,
        cumulative: totalSavings * (i + 1),
    }));

    const maxForecast = totalSavings * 12;

    const getGuidance = () => {
        const guidance = [];
        const toolNames = results.map((r) => r.tool.toLowerCase());

        if (toolNames.some((n) => n.includes("claude"))) {
            guidance.push({
                tool: "Claude",
                use: "Complex reasoning, long-context research, and nuanced writing.",
                icon: "🧠",
            });
        }
        if (toolNames.some((n) => n.includes("cursor") || n.includes("windsurf"))) {
            guidance.push({
                tool: "AI IDEs",
                use: "Direct codebase manipulation and agentic software engineering.",
                icon: "💻",
            });
        }
        if (toolNames.some((n) => n.includes("gemini"))) {
            guidance.push({
                tool: "Gemini",
                use: "Google Workspace integration, multimodal tasks, and 1M-2M token windows.",
                icon: "🌐",
            });
        }
        if (toolNames.some((n) => n.includes("api"))) {
            guidance.push({
                tool: "APIs",
                use: "Scaling custom workflows and production-grade applications.",
                icon: "🔌",
            });
        }
        if (toolNames.some((n) => n.includes("perplexity"))) {
            guidance.push({
                tool: "Perplexity",
                use: "Real-time research and source-cited information gathering.",
                icon: "🔍",
            });
        }
        if (toolNames.some((n) => n.includes("deepseek") || n.includes("mistral"))) {
            guidance.push({
                tool: "DeepSeek / Mistral",
                use: "High-performance, cost-effective inference for high-volume tasks.",
                icon: "📉",
            });
        }

        return guidance.length > 0
            ? guidance
            : [
                  {
                      tool: "General AI",
                      use: "Standardize on 1 frontier model to reduce subscription fatigue.",
                      icon: "🎯",
                  },
              ];
    };

    const platformGuidance = getGuidance();

    const estimatedSeats = Math.max(
        1,
        teamSize ||
            results.reduce((max, item) => Math.max(max, Number(item.seats) || 1), 1)
    );

    const marketComparison = [
        { name: "Windsurf Pro", cost: 15 * estimatedSeats, color: "bg-cyan-500" },
        { name: "GitHub Copilot", cost: 19 * estimatedSeats, color: "bg-zinc-100" },
        { name: "Gemini Advanced", cost: 20 * estimatedSeats, color: "bg-blue-500" },
        { name: "ChatGPT Team", cost: 30 * estimatedSeats, color: "bg-emerald-500" },
        { name: "Claude Team", cost: 30 * estimatedSeats, color: "bg-orange-500" },
        { name: "Cursor Business", cost: 40 * estimatedSeats, color: "bg-indigo-500" },
    ].sort((a, b) => a.cost - b.cost);

    const minMarket = marketComparison[0];
    const maxMarket = marketComparison[marketComparison.length - 1];

    return (
        <div className="space-y-8">
            {/* Executive Summary Header */}
            <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col justify-center rounded-3xl border border-white/10 bg-white/[0.03] p-8 shadow-xl">
                    <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-sky-400/60">
                        Current Investment
                    </h3>
                    <div className="flex items-center gap-8 sm:gap-12">
                        <div>
                            <span className="mb-1 block text-[10px] uppercase text-white/60">
                                Monthly
                            </span>
                            <span className="text-3xl font-black text-white">
                                ${totalCurrentSpend}
                            </span>
                        </div>
                        <div className="h-10 w-px bg-white/20" />
                        <div>
                            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-sky-300">
                                Potential Savings
                            </p>
                            <h2 className="text-4xl font-black text-white sm:text-5xl">
                                ${totalSavings}
                            </h2>
                            <p className="text-xs font-medium text-sky-300">
                                Identified Monthly Leaks
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-6 rounded-3xl border border-white/20 bg-blue-950 p-8 shadow-xl">
                    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                        <svg className="h-full w-full -rotate-90 transform">
                            <circle
                                cx="40"
                                cy="40"
                                r="36"
                                stroke="currentColor"
                                strokeWidth="4"
                                fill="transparent"
                                className="text-zinc-800"
                            />
                            <circle
                                cx="40"
                                cy="40"
                                r="36"
                                stroke="url(#gradient)"
                                strokeWidth="6"
                                fill="transparent"
                                strokeDasharray={226}
                                strokeDashoffset={226 - (226 * efficiencyScore) / 100}
                                strokeLinecap="round"
                                className="transition-all duration-[1500ms] ease-out"
                            />
                            <defs>
                                <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#0ea5e9" />
                                    <stop offset="100%" stopColor="#2563eb" />
                                </linearGradient>
                            </defs>
                        </svg>
                        <span className="absolute text-xl font-black text-white">
                            {efficiencyScore}%
                        </span>
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-sky-300">Efficiency Score</h4>
                        <p className="mt-1 text-xs leading-relaxed text-white/80">
                            Your stack is currently {efficiencyScore}% optimized. We found $
                            {totalSavings}/mo in recoverable leaks.
                        </p>
                    </div>
                </div>
            </div>

            {/* Analysis Grid */}
            <div className="grid gap-8 lg:grid-cols-2">
                {/* Monthly Target Card */}
                <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-white/[0.03] p-10 shadow-xl">
                    <div className="mb-8 flex items-center justify-between">
                        <h3 className="text-sm font-semibold uppercase tracking-widest text-sky-300">
                            Spend Optimization
                        </h3>
                        <span className="rounded-full border border-green-500/40 bg-green-500/20 px-3 py-1 text-[10px] font-bold text-green-300">
                            -{savingsPercentage}%
                        </span>
                    </div>

                    <div className="space-y-8">
                        <div>
                            <div className="mb-2 flex justify-between text-xs">
                                <span className="uppercase text-white/60">Current</span>
                                <span className="font-bold text-white">${totalCurrentSpend}</span>
                            </div>
                            <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
                                <div className="h-full w-full bg-white/20" />
                            </div>
                        </div>

                        <div>
                            <div className="mb-2 flex justify-between text-xs">
                                <span className="font-bold uppercase text-sky-300">
                                    Optimized Goal
                                </span>
                                <span className="font-bold text-white">${optimizedSpend}</span>
                            </div>
                            <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
                                <div
                                    className="h-full bg-gradient-to-r from-sky-500 to-blue-500 shadow-[0_0_15px_rgba(14,165,233,0.5)] transition-all duration-700"
                                    style={{ width: `${optimizedWidthPct}%` }}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Savings Forecast Line Graph */}
                <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-white/[0.03] p-10 shadow-xl">
                    <div className="mb-8 flex items-center justify-between">
                        <h3 className="text-sm font-semibold uppercase tracking-widest text-sky-300">
                            12-Month Trajectory
                        </h3>
                        <span className="text-2xl font-black text-white">${maxForecast}</span>
                    </div>

                    <div className="relative h-24 w-full">
                        {maxForecast > 0 ? (
                            <svg
                                className="h-full w-full overflow-visible"
                                preserveAspectRatio="none"
                                viewBox="0 0 100 100"
                            >
                                <defs>
                                    <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                                        <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.3" />
                                        <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
                                    </linearGradient>
                                </defs>
                                <path
                                    d={`M 0 100 ${forecastData
                                        .map(
                                            (d) =>
                                                `L ${(d.month - 1) * 9.09} ${
                                                    100 - (d.cumulative / maxForecast) * 100
                                                }`
                                        )
                                        .join(" ")} L 100 100 Z`}
                                    fill="url(#areaGradient)"
                                />
                                <path
                                    d={`M 0 100 ${forecastData
                                        .map(
                                            (d) =>
                                                `L ${(d.month - 1) * 9.09} ${
                                                    100 - (d.cumulative / maxForecast) * 100
                                                }`
                                        )
                                        .join(" ")}`}
                                    fill="none"
                                    stroke="#0ea5e9"
                                    strokeWidth="3"
                                    strokeLinecap="round"
                                />
                            </svg>
                        ) : (
                            <div className="flex h-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.02] text-xs text-sky-200/60">
                                Already optimized — $0/mo redundant spend detected.
                            </div>
                        )}
                    </div>
                    <div className="mt-4 flex justify-between text-[10px] font-bold uppercase tracking-widest text-white/60">
                        <span>Month 1</span>
                        <span>Month 12</span>
                    </div>
                </div>
            </div>

            {/* Middle Row: Insight Cards */}
            <div className="grid gap-6 md:grid-cols-2">
                <div className="flex items-start gap-4 rounded-3xl border border-sky-500/40 bg-sky-500/10 p-6 shadow-lg">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/30 text-xl">
                        💡
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-sky-300">Top Insight</h4>
                        <p className="mt-1 text-sm text-sky-100/90">
                            {topSavingsTool && topSavingsTool.savings > 0 ? (
                                <>
                                    Switching{" "}
                                    <span className="font-bold text-white">
                                        {topSavingsTool.tool}
                                    </span>{" "}
                                    to{" "}
                                    <span className="font-bold text-white">
                                        {topSavingsTool.recommendedPlan}
                                    </span>{" "}
                                    saves you{" "}
                                    <span className="font-bold text-white">
                                        ${topSavingsTool.savings}/mo
                                    </span>
                                    .
                                </>
                            ) : (
                                "No major single-tool overspend detected across your active subscriptions."
                            )}
                        </p>
                    </div>
                </div>
                <div className="flex items-start gap-4 rounded-3xl border border-green-500/40 bg-green-500/10 p-6 shadow-lg">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-3xl bg-green-500/30 text-xl">
                        📈
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-green-300">Market Benchmark</h4>
                        <p className="mt-1 text-sm text-green-100/90">
                            Your{" "}
                            <span className="font-bold text-white">
                                {savingsPercentage}% potential savings
                            </span>{" "}
                            positions your team ahead of typical un-audited AI stacks.
                        </p>
                    </div>
                </div>
            </div>

            {/* Strategic Platform Guidance */}
            <div className="rounded-3xl border border-zinc-700 bg-zinc-900/60 p-8 shadow-xl backdrop-blur-md">
                <h3 className="mb-8 text-sm font-semibold uppercase tracking-widest text-zinc-300">
                    Strategic Stack Guidance
                </h3>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {platformGuidance.map((item, idx) => (
                        <div
                            key={idx}
                            className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/10 p-4"
                        >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-xl">
                                {item.icon}
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-white">{item.tool}</h4>
                                <p className="text-xs leading-relaxed text-zinc-200">{item.use}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Market Benchmarking: Least to Highest */}
            <div className="rounded-3xl border border-zinc-700 bg-zinc-900/60 p-8 shadow-xl backdrop-blur-md">
                <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                        <h3 className="text-sm font-semibold uppercase tracking-widest text-zinc-300">
                            Market Price Index
                        </h3>
                        <p className="mt-1 text-xs text-zinc-400">
                            Est. cost for {estimatedSeats} seat{estimatedSeats === 1 ? "" : "s"} across the industry
                        </p>
                    </div>
                    <div className="flex gap-4">
                        <div className="rounded-xl border border-green-500/40 bg-green-500/20 px-4 py-2">
                            <span className="block text-[10px] font-bold uppercase text-green-300">
                                Least Cost
                            </span>
                            <span className="text-sm font-bold text-white">${minMarket.cost}/mo</span>
                        </div>
                        <div className="rounded-xl border border-red-500/40 bg-red-500/20 px-4 py-2">
                            <span className="block text-[10px] font-bold uppercase text-red-300">
                                Highest Cost
                            </span>
                            <span className="text-sm font-bold text-white">${maxMarket.cost}/mo</span>
                        </div>
                    </div>
                </div>

                <div className="flex h-40 items-end justify-between gap-3 px-2 pb-6">
                    {marketComparison.map((item, idx) => {
                        const height = maxMarket.cost > 0 ? (item.cost / maxMarket.cost) * 100 : 20;
                        return (
                            <div
                                key={idx}
                                className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2"
                            >
                                <div className="absolute -bottom-6 w-full overflow-hidden text-center">
                                    <span className="whitespace-nowrap text-[9px] font-medium text-zinc-400">
                                        {item.name}
                                    </span>
                                </div>
                                <div
                                    className={`w-full max-w-[40px] rounded-t-lg ${item.color} opacity-70 transition-all duration-700 group-hover:opacity-100`}
                                    style={{ height: `${height}%`, transitionDelay: `${idx * 50}ms` }}
                                >
                                    <div className="absolute -top-6 left-0 w-full text-center opacity-0 transition-opacity group-hover:opacity-100">
                                        <span className="text-[10px] font-bold text-white">
                                            ${item.cost}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
