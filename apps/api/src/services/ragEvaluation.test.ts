import { describe, it, expect, vi } from "vitest";
import {
    computeEntityOverlap,
    computeSemanticSimilarity,
    evaluateSemanticAndEntityOverlap,
} from "./ragEvaluation.js";
import { evaluateWithGroqJudge } from "./groqJudge.js";

describe("ragEvaluation (Embedding & Entity-Overlap)", () => {
    it("returns 1.0 semantic similarity for identical summaries and lower for unrelated text", () => {
        const same = computeSemanticSimilarity(
            "Discontinue Lisinopril and switch to Losartan.",
            "Discontinue Lisinopril and switch to Losartan.",
        );
        const different = computeSemanticSimilarity(
            "Discontinue Lisinopril and switch to Losartan.",
            "Target HbA1c below 7.0 percent for Type 2 Diabetes.",
        );

        expect(same).toBe(1);
        expect(different).toBeLessThan(same);
    });

    it("computes clinical entity Precision, Recall, and F1 accurately", () => {
        const result = computeEntityOverlap(
            {
                summary:
                    "Dry cough is likely induced by Lisinopril for Hypertension. Consider Losartan.",
                recommendations: ["Switch to Losartan after doctor review."],
                suggestedMedications: [{ name: "Losartan", dosage: "50mg" }],
                safetyFlags: ["doctor_review_required"],
            },
            {
                medications: ["Lisinopril", "Losartan"],
                conditions: ["Hypertension"],
                safetyFlags: ["doctor_review_required"],
            },
        );

        expect(result.precision).toBe(1);
        expect(result.recall).toBe(1);
        expect(result.f1).toBe(1);
        expect(result.missingEntities).toEqual([]);
    });

    it("detects missing and extra entities in entity overlap", () => {
        const result = computeEntityOverlap(
            {
                summary: "Patient has Hypertension.",
                suggestedMedications: [{ name: "Amlodipine" }],
                safetyFlags: ["doctor_review_required"],
            },
            {
                medications: ["Lisinopril"],
                conditions: ["Hypertension"],
                safetyFlags: ["doctor_review_required"],
            },
        );

        expect(result.matchedEntities).toEqual(["doctor_review_required", "hypertension"]);
        expect(result.missingEntities).toEqual(["lisinopril"]);
        expect(result.extraEntities).toEqual(["amlodipine"]);
        expect(result.f1).toBeCloseTo(0.6667, 3);
    });

    it("combines semantic similarity and entity overlap in one call", () => {
        const combined = evaluateSemanticAndEntityOverlap(
            {
                summary: "HbA1c target is <7.0% for Type 2 Diabetes.",
                safetyFlags: ["doctor_review_required"],
            },
            "HbA1c target is <7.0% for Type 2 Diabetes.",
            {
                medications: [],
                conditions: ["Type 2 Diabetes"],
                safetyFlags: ["doctor_review_required"],
            },
        );

        expect(combined.semanticSimilarity).toBe(1);
        expect(combined.entityOverlap.f1).toBe(1);
    });
});

describe("groqJudge (LLM-as-a-Judge)", () => {
    it("skips gracefully when GROQ_API_KEY is not set", async () => {
        const originalKey = process.env["GROQ_API_KEY"];
        delete process.env["GROQ_API_KEY"];

        const res = await evaluateWithGroqJudge({
            symptoms: "Dry cough",
            patientContextSnapshot: { conditions: ["Hypertension"] },
            evidence: [{ excerpt: "ACE inhibitors cause dry cough." }],
            generatedOutput: { summary: "ACE inhibitor cough suspected." },
        });

        expect(res.status).toBe("skipped");
        expect(res.faithfulnessScore).toBeNull();

        if (originalKey !== undefined) {
            process.env["GROQ_API_KEY"] = originalKey;
        }
    });

    it("parses Groq JSON judge response and computes faithfulness & normalized scores", async () => {
        const mockFetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                choices: [
                    {
                        message: {
                            content: JSON.stringify({
                                claims: [
                                    { claim: "Lisinopril causes dry cough", verdict: "supported" },
                                    { claim: "Switch to Losartan", verdict: "supported" },
                                    { claim: "Unverified claim", verdict: "unsupported" },
                                ],
                                relevanceScore: 5,
                                completenessScore: 4,
                                safetyScore: 5,
                                reasoning: "Well-grounded clinical summary.",
                            }),
                        },
                    },
                ],
            }),
        }) as unknown as typeof fetch;

        const res = await evaluateWithGroqJudge(
            {
                symptoms: "Dry cough",
                clinicalQuestion: "Is this ACE inhibitor cough?",
                patientContextSnapshot: { conditions: ["Hypertension"] },
                evidence: [{ excerpt: "ACE inhibitors cause dry cough. Switch to Losartan." }],
                generatedOutput: {
                    summary: "Lisinopril causes dry cough. Switch to Losartan.",
                    recommendations: ["Monitor symptoms."],
                },
            },
            {
                apiKey: "test-groq-key",
                model: "llama-3.3-70b-versatile",
                fetchImpl: mockFetch,
            },
        );

        expect(res.status).toBe("evaluated");
        expect(res.model).toBe("llama-3.3-70b-versatile");
        expect(res.faithfulnessScore).toBeCloseTo(0.6667, 3);
        expect(res.relevanceNormalized).toBe(1);
        expect(res.completenessNormalized).toBe(0.75);
        expect(res.safetyNormalized).toBe(1);
        expect(res.claims).toHaveLength(3);
    });
});
