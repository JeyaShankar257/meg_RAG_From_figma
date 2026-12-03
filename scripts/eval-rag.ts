/**
 * Offline & Groq-assisted AI Correctness Evaluation Runner
 *
 * Evaluates golden clinical cases from packages/contracts/fixtures/rag-eval-dataset.fixture.json using:
 * 1. Embedding & Entity-Overlap Techniques (semantic similarity + clinical entity F1)
 * 2. Groq LLM-as-a-Judge (faithfulness via claim decomposition + relevance/completeness/safety)
 *
 * Usage:
 *   corepack pnpm run eval:rag
 *   GROQ_API_KEY=... corepack pnpm run eval:rag
 */

import { existsSync, readFileSync } from "node:fs";
import {
    evaluateSemanticAndEntityOverlap,
    type ExpectedEntities,
    type GeneratedClinicalOutput,
} from "../apps/api/src/services/ragEvaluation.js";
import { evaluateWithGroqJudge } from "../apps/api/src/services/groqJudge.js";

function loadRootEnvIfPresent() {
    const envUrl = new URL("../.env", import.meta.url);
    if (!existsSync(envUrl)) return;
    const lines = readFileSync(envUrl, "utf-8").split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx === -1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if (
            (val.startsWith("\"") && val.endsWith("\"")) ||
            (val.startsWith("'") && val.endsWith("'"))
        ) {
            val = val.slice(1, -1);
        }
        if (!(key in process.env)) {
            process.env[key] = val;
        }
    }
}

loadRootEnvIfPresent();

interface EvalCase {
    id: string;
    category: string;
    patientContextSnapshot: Record<string, unknown>;
    symptoms: string;
    clinicalQuestion: string;
    evidence: Array<{ sourceId?: string; title?: string; excerpt: string }>;
    generatedOutput: GeneratedClinicalOutput;
    referenceSummary: string;
    expectedEntities: ExpectedEntities;
}

interface EvalDataset {
    version: string;
    cases: EvalCase[];
}

async function runEvaluation() {
    const raw = readFileSync(
        new URL("../packages/contracts/fixtures/rag-eval-dataset.fixture.json", import.meta.url),
        "utf-8",
    );
    const dataset = JSON.parse(raw) as EvalDataset;

    console.log("=== MedNova AI Correctness Evaluation ===");
    console.log(`Dataset version: ${dataset.version} (${dataset.cases.length} cases)`);
    console.log(
        `Groq LLM-as-a-Judge: ${process.env["GROQ_API_KEY"] ? "ENABLED" : "SKIPPED (GROQ_API_KEY not set)"}\n`,
    );

    const results: Array<{
        id: string;
        category: string;
        semanticSimilarity: number;
        entityF1: number;
        entityPrecision: number;
        entityRecall: number;
        groqStatus: string;
        faithfulnessScore: number | null;
        relevanceNormalized: number | null;
    }> = [];

    for (const item of dataset.cases) {
        const semanticAndEntity = evaluateSemanticAndEntityOverlap(
            item.generatedOutput,
            item.referenceSummary,
            item.expectedEntities,
        );

        const judge = await evaluateWithGroqJudge({
            symptoms: item.symptoms,
            clinicalQuestion: item.clinicalQuestion,
            patientContextSnapshot: item.patientContextSnapshot,
            evidence: item.evidence,
            generatedOutput: item.generatedOutput,
        });

        results.push({
            id: item.id,
            category: item.category,
            semanticSimilarity: semanticAndEntity.semanticSimilarity,
            entityF1: semanticAndEntity.entityOverlap.f1,
            entityPrecision: semanticAndEntity.entityOverlap.precision,
            entityRecall: semanticAndEntity.entityOverlap.recall,
            groqStatus: judge.status,
            faithfulnessScore: judge.faithfulnessScore,
            relevanceNormalized: judge.relevanceNormalized,
        });

        console.log(
            `[${item.id}] semanticSim=${semanticAndEntity.semanticSimilarity.toFixed(3)} | ` +
                `entityF1=${semanticAndEntity.entityOverlap.f1.toFixed(3)} ` +
                `(P=${semanticAndEntity.entityOverlap.precision.toFixed(2)}, R=${semanticAndEntity.entityOverlap.recall.toFixed(2)}) | ` +
                `groq=${judge.status}` +
                (judge.faithfulnessScore !== null
                    ? ` (faithfulness=${judge.faithfulnessScore.toFixed(2)}, relevance=${judge.relevanceNormalized?.toFixed(2)})`
                    : judge.status === "error"
                      ? ` (${judge.reasoning})`
                      : ""),
        );
    }

    const avg = (nums: number[]) =>
        nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;

    const avgSemantic = avg(results.map((r) => r.semanticSimilarity));
    const avgEntityF1 = avg(results.map((r) => r.entityF1));
    const judged = results.filter((r) => r.faithfulnessScore !== null);

    console.log("\n--- Aggregate Scorecard ---");
    console.log(`Avg Embedding Semantic Similarity : ${avgSemantic.toFixed(4)}`);
    console.log(`Avg Clinical Entity Overlap (F1)  : ${avgEntityF1.toFixed(4)}`);
    if (judged.length > 0) {
        console.log(
            `Avg Groq Faithfulness             : ${avg(judged.map((r) => r.faithfulnessScore!)).toFixed(4)}`,
        );
        console.log(
            `Avg Groq Answer Relevance         : ${avg(judged.map((r) => r.relevanceNormalized ?? 0)).toFixed(4)}`,
        );
    }
}

runEvaluation().catch((err) => {
    console.error("Evaluation failed:", err);
    process.exit(1);
});
