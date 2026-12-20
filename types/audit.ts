export type OptimizationPriority = "cost" | "balanced" | "performance";

export type UserRequirements = {
    monthlyBudget?: number | null;
    priority: OptimizationPriority;
    complianceNeeds: string[];
    requiredCapabilities: string[];
    customNotes: string;
};

export type ToolInput = {
    tool: string;
    plan: string;
    monthlySpend: number;
    seats: number;
};

export type AuditRequest = {
    tools: ToolInput[];
    teamSize: number;
    useCase: string;
    requirements?: UserRequirements;
};

export type AuditActionType = "keep" | "downgrade" | "consolidate" | "cancel" | "negotiate";

export type AuditResult = {
    tool: string;
    currentSpend: number;
    originalPlan: string;
    seats: number;
    recommendedPlan: string;
    savings: number;
    reason: string;
    severity: "low" | "medium" | "high";
    actionType?: AuditActionType;
    requirementFit?: string;
    matchScore?: number;
};

export type RecommendedStackItem = {
    tool: string;
    tier: string;
    estimatedMonthlyCost: number;
    coversCapabilities: string[];
    rationale: string;
};

export type AIInsightItem = {
    id: string;
    type: "summary" | "anomaly" | "optimization" | "forecast" | "risk" | "requirement";
    icon: string;
    label: string;
    headline: string;
    detail: string;
};

export type MigrationStep = {
    step: number;
    title: string;
    impactMonthly: number;
    effort: "low" | "medium" | "high";
    description: string;
};

export type AuditReportResponse = {
    results: AuditResult[];
    executiveSummary: string;
    recommendedStack: RecommendedStackItem[];
    insights: AIInsightItem[];
    migrationPlan: MigrationStep[];
    requirementAlignmentScore: number;
    requirementSummary: string;
    poweredBy: "gemini" | "rules-fallback";
    modelUsed?: string;
};
