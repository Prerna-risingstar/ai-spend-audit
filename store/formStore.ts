import { create } from "zustand";
import { persist } from "zustand/middleware";
import { OptimizationPriority, UserRequirements } from "@/types/audit";

export type ToolEntry = {
    id: string;
    tool: string;
    customToolName?: string;
    plan: string;
    monthlySpend: string;
    seats: string;
};

type FormState = {
    toolEntries: ToolEntry[];
    teamSize: string;
    useCase: string;
    requirements: UserRequirements;
    setToolEntries: (entries: ToolEntry[]) => void;
    setTeamSize: (size: string) => void;
    setUseCase: (useCase: string) => void;
    setRequirements: (partial: Partial<UserRequirements>) => void;
    toggleCompliance: (item: string) => void;
    toggleCapability: (item: string) => void;
    setPriority: (priority: OptimizationPriority) => void;
    addTool: () => void;
    removeTool: (id: string) => void;
    updateTool: (id: string, field: keyof ToolEntry, value: string) => void;
    applyPreset: (preset: "startup-dev" | "content-team" | "lean-solo") => void;
};

const defaultRequirements: UserRequirements = {
    monthlyBudget: null,
    priority: "balanced",
    complianceNeeds: [],
    requiredCapabilities: ["Code Generation & IDE"],
    customNotes: "",
};

export const useFormStore = create<FormState>()(
    persist(
        (set) => ({
            toolEntries: [
                { id: "1", tool: "ChatGPT", plan: "Plus", monthlySpend: "20", seats: "1" },
            ],
            teamSize: "5",
            useCase: "Coding",
            requirements: defaultRequirements,

            setToolEntries: (entries) => set({ toolEntries: entries }),
            setTeamSize: (size) => set({ teamSize: size }),
            setUseCase: (useCase) => set({ useCase }),
            setRequirements: (partial) =>
                set((state) => ({
                    requirements: { ...state.requirements, ...partial },
                })),
            setPriority: (priority) =>
                set((state) => ({
                    requirements: { ...state.requirements, priority },
                })),
            toggleCompliance: (item) =>
                set((state) => {
                    const exists = state.requirements.complianceNeeds.includes(item);
                    let next: string[];
                    if (item === "No Strict Compliance") {
                        next = exists ? [] : ["No Strict Compliance"];
                    } else {
                        const filtered = state.requirements.complianceNeeds.filter(
                            (c) => c !== "No Strict Compliance"
                        );
                        next = exists
                            ? filtered.filter((c) => c !== item)
                            : [...filtered, item];
                    }
                    return {
                        requirements: { ...state.requirements, complianceNeeds: next },
                    };
                }),
            toggleCapability: (item) =>
                set((state) => {
                    const exists = state.requirements.requiredCapabilities.includes(item);
                    const next = exists
                        ? state.requirements.requiredCapabilities.filter((c) => c !== item)
                        : [...state.requirements.requiredCapabilities, item];
                    return {
                        requirements: { ...state.requirements, requiredCapabilities: next },
                    };
                }),

            addTool: () =>
                set((state) => ({
                    toolEntries: [
                        ...state.toolEntries,
                        {
                            id: Math.random().toString(36).substring(2, 9),
                            tool: "Claude",
                            plan: "Pro",
                            monthlySpend: "20",
                            seats: "1",
                        },
                    ],
                })),

            removeTool: (id) =>
                set((state) => ({
                    toolEntries: state.toolEntries.filter((t) => t.id !== id),
                })),

            updateTool: (id, field, value) =>
                set((state) => ({
                    toolEntries: state.toolEntries.map((t) =>
                        t.id === id ? { ...t, [field]: value } : t
                    ),
                })),

            applyPreset: (preset) =>
                set(() => {
                    if (preset === "startup-dev") {
                        return {
                            teamSize: "8",
                            useCase: "Coding",
                            toolEntries: [
                                { id: "p1", tool: "Cursor", plan: "Business", monthlySpend: "320", seats: "8" },
                                { id: "p2", tool: "GitHub Copilot", plan: "Business", monthlySpend: "152", seats: "8" },
                                { id: "p3", tool: "ChatGPT", plan: "Team", monthlySpend: "240", seats: "8" },
                                { id: "p4", tool: "Perplexity", plan: "Pro", monthlySpend: "60", seats: "3" },
                            ],
                            requirements: {
                                monthlyBudget: 400,
                                priority: "balanced",
                                complianceNeeds: ["SOC2 / Zero Data Retention"],
                                requiredCapabilities: ["Code Generation & IDE", "Real-Time Web Search"],
                                customNotes:
                                    "We want to eliminate overlapping coding assistants while keeping SOC2/zero-data-retention privacy for our codebase.",
                            },
                        };
                    }
                    if (preset === "content-team") {
                        return {
                            teamSize: "6",
                            useCase: "Writing & Content",
                            toolEntries: [
                                { id: "c1", tool: "Jasper / Copy.ai", plan: "Pro", monthlySpend: "294", seats: "6" },
                                { id: "c2", tool: "ChatGPT", plan: "Team", monthlySpend: "180", seats: "6" },
                                { id: "c3", tool: "Midjourney", plan: "Standard", monthlySpend: "90", seats: "3" },
                                { id: "c4", tool: "Fireflies / Otter", plan: "Business", monthlySpend: "174", seats: "6" },
                            ],
                            requirements: {
                                monthlyBudget: 350,
                                priority: "cost",
                                complianceNeeds: ["Team Admin & SSO"],
                                requiredCapabilities: [
                                    "Long-Context Docs / PDFs",
                                    "Image / Video / Audio Gen",
                                    "Meeting Notes & Transcription",
                                ],
                                customNotes:
                                    "Marketing team spends too much on copywriting wrappers. Keep brand voice quality high while cutting total spend under $350/mo.",
                            },
                        };
                    }
                    return {
                        teamSize: "2",
                        useCase: "Mixed / Enterprise",
                        toolEntries: [
                            { id: "l1", tool: "Claude", plan: "Team", monthlySpend: "150", seats: "2" },
                            { id: "l2", tool: "Gemini", plan: "Advanced", monthlySpend: "40", seats: "2" },
                            { id: "l3", tool: "Perplexity", plan: "Pro", monthlySpend: "40", seats: "2" },
                        ],
                        requirements: {
                            monthlyBudget: 80,
                            priority: "cost",
                            complianceNeeds: ["No Strict Compliance"],
                            requiredCapabilities: ["Long-Context Docs / PDFs", "Real-Time Web Search"],
                            customNotes:
                                "Two-person founding team looking for maximum capability under $80/mo total.",
                        },
                    };
                }),
        }),
        {
            name: "spend-audit-storage",
        }
    )
);
