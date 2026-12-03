import {
    cosineSimilarity,
    generateGeminiCompatibleEmbedding,
} from "./ragRetrieval.js";

export interface ExpectedEntities {
    medications: string[];
    conditions: string[];
    safetyFlags: string[];
}

export interface GeneratedClinicalOutput {
    summary: string;
    recommendations?: string[];
    suggestedMedications?: Array<{
        name: string;
        dosage?: string;
        frequency?: string;
    }>;
    safetyFlags?: string[];
}

export interface EntityOverlapResult {
    precision: number;
    recall: number;
    f1: number;
    matchedEntities: string[];
    missingEntities: string[];
    extraEntities: string[];
}

export interface SemanticEvalResult {
    semanticSimilarity: number;
    entityOverlap: EntityOverlapResult;
}

function normalizeToken(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Computes embedding cosine similarity between a generated clinical summary
 * and a reference summary using 768-dim Gemini-compatible embeddings.
 */
export function computeSemanticSimilarity(
    generatedText: string,
    referenceText: string,
    embeddingModel = "text-embedding-004",
): number {
    const cleanGen = generatedText.trim();
    const cleanRef = referenceText.trim();
    if (!cleanGen || !cleanRef) {
        return 0;
    }

    const genVec = generateGeminiCompatibleEmbedding(cleanGen, embeddingModel);
    const refVec = generateGeminiCompatibleEmbedding(cleanRef, embeddingModel);
    return Number(cosineSimilarity(genVec, refVec).toFixed(4));
}

/**
 * Extracts normalized clinical entities from generated output and computes
 * Precision, Recall, and F1 against expected medications, conditions, and safety flags.
 */
export function computeEntityOverlap(
    output: GeneratedClinicalOutput,
    expected: ExpectedEntities,
): EntityOverlapResult {
    const combinedText = [
        output.summary,
        ...(output.recommendations ?? []),
    ]
        .join(" ")
        .toLowerCase();

    const expectedSet = new Set<string>();
    for (const item of [
        ...expected.medications,
        ...expected.conditions,
        ...expected.safetyFlags,
    ]) {
        const norm = normalizeToken(item);
        if (norm) expectedSet.add(norm);
    }

    const predictedSet = new Set<string>();
    for (const med of output.suggestedMedications ?? []) {
        const norm = normalizeToken(med.name);
        if (norm) predictedSet.add(norm);
    }
    for (const flag of output.safetyFlags ?? []) {
        const norm = normalizeToken(flag);
        if (norm) predictedSet.add(norm);
    }
    // Also detect expected clinical terms mentioned in generated summary/recommendations
    for (const expectedTerm of expectedSet) {
        if (combinedText.includes(expectedTerm)) {
            predictedSet.add(expectedTerm);
        }
    }

    if (expectedSet.size === 0 && predictedSet.size === 0) {
        return {
            precision: 1,
            recall: 1,
            f1: 1,
            matchedEntities: [],
            missingEntities: [],
            extraEntities: [],
        };
    }

    const matchedEntities: string[] = [];
    const missingEntities: string[] = [];
    const extraEntities: string[] = [];

    for (const exp of expectedSet) {
        if (predictedSet.has(exp)) {
            matchedEntities.push(exp);
        } else {
            missingEntities.push(exp);
        }
    }

    for (const pred of predictedSet) {
        if (!expectedSet.has(pred)) {
            extraEntities.push(pred);
        }
    }

    const tp = matchedEntities.length;
    const precision = predictedSet.size > 0 ? tp / predictedSet.size : 0;
    const recall = expectedSet.size > 0 ? tp / expectedSet.size : 0;
    const f1 =
        precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    return {
        precision: Number(precision.toFixed(4)),
        recall: Number(recall.toFixed(4)),
        f1: Number(f1.toFixed(4)),
        matchedEntities: matchedEntities.sort(),
        missingEntities: missingEntities.sort(),
        extraEntities: extraEntities.sort(),
    };
}

/**
 * Runs both lightweight semantic similarity and clinical entity-overlap scoring.
 */
export function evaluateSemanticAndEntityOverlap(
    output: GeneratedClinicalOutput,
    referenceSummary: string,
    expectedEntities: ExpectedEntities,
): SemanticEvalResult {
    return {
        semanticSimilarity: computeSemanticSimilarity(output.summary, referenceSummary),
        entityOverlap: computeEntityOverlap(output, expectedEntities),
    };
}
