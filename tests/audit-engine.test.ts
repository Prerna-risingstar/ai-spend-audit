import { describe, it, expect } from "vitest";
import { buildFallbackAuditReport, generateAudit } from "@/lib/audit-engine";
import { extractJsonFromGeminiText } from "@/lib/gemini";

describe("requirements-aware audit engine", () => {
    it("detects Cursor + GitHub Copilot overlap and cancels Copilot", () => {
        const results = generateAudit({
            teamSize: 5,
            useCase: "Coding",
            tools: [
                { tool: "Cursor", plan: "Pro", monthlySpend: 100, seats: 5 },
                { tool: "GitHub Copilot", plan: "Business", monthlySpend: 95, seats: 5 },
            ],
            requirements: {
                priority: "balanced",
                complianceNeeds: [],
                requiredCapabilities: ["Code Generation & IDE"],
                customNotes: "",
            },
        });

        const copilot = results.find((r) => r.tool === "GitHub Copilot");
        expect(copilot?.savings).toBe(95);
        expect(copilot?.actionType).toBe("cancel");
    });

    it("preserves Cursor Business when SOC2 / Zero Data Retention is required", () => {
        const results = generateAudit({
            teamSize: 2,
            useCase: "Coding",
            tools: [{ tool: "Cursor", plan: "Business", monthlySpend: 80, seats: 2 }],
            requirements: {
                priority: "balanced",
                complianceNeeds: ["SOC2 / Zero Data Retention"],
                requiredCapabilities: ["Code Generation & IDE"],
                customNotes: "Need strict ZDR",
            },
        });

        expect(results[0].savings).toBe(0);
        expect(results[0].actionType).toBe("keep");
    });

    it("evaluates target monthly budget in fallback report", () => {
        const report = buildFallbackAuditReport({
            teamSize: 6,
            useCase: "Writing & Content",
            tools: [
                { tool: "Jasper / Copy.ai", plan: "Pro", monthlySpend: 294, seats: 6 },
                { tool: "ChatGPT", plan: "Team", monthlySpend: 180, seats: 6 },
            ],
            requirements: {
                monthlyBudget: 200,
                priority: "cost",
                complianceNeeds: [],
                requiredCapabilities: ["Long-Context Docs / PDFs"],
                customNotes: "Cut redundant copywriting wrapper",
            },
        });

        expect(report.results.find((r) => r.tool === "Jasper / Copy.ai")?.savings).toBe(294);
        expect(report.recommendedStack.length).toBeGreaterThan(0);
        expect(report.insights.length).toBe(5);
        expect(report.requirementSummary).toContain("$200/mo");
    });
});

describe("extractJsonFromGeminiText", () => {
    it("strips markdown fences around JSON payloads", () => {
        const raw = '```json\n{"recommendedTool": "Cursor", "savings": 40}\n```';
        expect(JSON.parse(extractJsonFromGeminiText(raw))).toEqual({
            recommendedTool: "Cursor",
            savings: 40,
        });
    });
});
