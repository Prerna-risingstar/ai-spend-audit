export const pricingData = {
    cursor: {
        hobby: 0,
        pro: 20,
        business: 40,
    },
    chatgpt: {
        free: 0,
        plus: 20,
        team: 30,
        enterprise: 60,
    },
    claude: {
        free: 0,
        pro: 20,
        team: 30,
    },
    copilot: {
        individual: 10,
        business: 19,
        enterprise: 39,
    },
    gemini: {
        free: 0,
        advanced: 20,
        workspace: 24,
    },
    windsurf: {
        free: 0,
        pro: 15,
        business: 29,
    },
    perplexity: {
        free: 0,
        pro: 20,
        enterprise: 40,
    },
    deepseek: {
        api_avg: 1, // Normalized cost factor
    },
    midjourney: {
        basic: 10,
        standard: 30,
        pro: 60,
    },
    jasper: {
        creator: 49,
        pro: 69,
    },
    fireflies: {
        free: 0,
        pro: 18,
        business: 29,
    },
};

export const TOOL_CATALOG_OPTIONS = [
    "Cursor",
    "GitHub Copilot",
    "Claude",
    "ChatGPT",
    "Anthropic API",
    "OpenAI API",
    "Gemini",
    "Windsurf",
    "Perplexity",
    "Jasper / Copy.ai",
    "Fireflies / Otter",
    "Midjourney",
    "DeepSeek",
    "Custom / Other",
] as const;

export const COMPLIANCE_OPTIONS = [
    "SOC2 / Zero Data Retention",
    "HIPAA / Healthcare",
    "Team Admin & SSO",
    "Self-Hosted / Open Weights",
    "No Strict Compliance",
] as const;

export const CAPABILITY_OPTIONS = [
    "Code Generation & IDE",
    "Long-Context Docs / PDFs",
    "Real-Time Web Search",
    "Image / Video / Audio Gen",
    "Meeting Notes & Transcription",
    "High-Volume API / Automation",
] as const;

export const USE_CASE_OPTIONS = [
    "Coding",
    "Writing & Content",
    "Research & Strategy",
    "Data Analysis",
    "Image & Video Gen",
    "Customer Support",
    "Sales & Outreach",
    "Mixed / Enterprise",
] as const;
