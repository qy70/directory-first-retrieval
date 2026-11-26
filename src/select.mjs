/**
 * Pass 1 Selection Interfaces & Implementations:
 * - Deterministic keyword-rule selector (zero external calls, default)
 * - Pluggable LLM selector adapter (inject any model completion callback)
 */

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'for', 'from',
  'how', 'i', 'if', 'in', 'into', 'is', 'it', 'me', 'my', 'of', 'on', 'or',
  'our', 'please', 'she', 'should', 'so', 'that', 'the', 'their', 'them',
  'there', 'these', 'they', 'this', 'to', 'us', 'was', 'we', 'what', 'when',
  'where', 'which', 'who', 'why', 'will', 'with', 'would', 'you', 'your'
]);

const CJK_SEQ_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]+/g;
const LATIN_TOKEN_RE = /[a-z0-9]+(?:[-_][a-z0-9]+)*/g;

/**
 * Tokenize English/ASCII words (including compound + split parts) and CJK bigrams/unigrams.
 *
 * @param {string} text
 * @returns {Set<string>}
 */
export function tokenizeForMatch(text) {
  const tokens = new Set();
  if (!text) return tokens;

  const lower = String(text).toLowerCase();
  const latinMatches = lower.match(LATIN_TOKEN_RE) ?? [];
  for (const raw of latinMatches) {
    if (!STOPWORDS.has(raw) && raw.length >= 2) {
      tokens.add(raw);
    }
    if (raw.includes('-') || raw.includes('_')) {
      for (const part of raw.split(/[-_]+/)) {
        if (!STOPWORDS.has(part) && part.length >= 2) {
          tokens.add(part);
        }
      }
    }
  }

  const cjkRuns = lower.match(CJK_SEQ_RE) ?? [];
  for (const run of cjkRuns) {
    for (let i = 0; i < run.length; i += 1) {
      tokens.add(run[i]);
      if (i + 1 < run.length) {
        tokens.add(run.slice(i, i + 2));
      }
    }
  }

  return tokens;
}

function scoreField(queryTokens, fieldTokens, weight) {
  let hits = 0;
  const matched = [];
  for (const q of queryTokens) {
    if (fieldTokens.has(q)) {
      hits += 1;
      matched.push(q);
    }
  }
  return { score: hits * weight, matched };
}

/**
 * Create a deterministic keyword-rule selector for Pass 1 directory routing.
 * By default, skips `resident` groups during selection because Pass 2 always
 * injects resident groups deterministically without consuming Pass 1 selection slots.
 *
 * @param {{
 *   maxGroups?: number,
 *   minScore?: number,
 *   skipResident?: boolean,
 *   weights?: { id?: number, tags?: number, title?: number, summary?: number }
 * }} [options]
 */
export function createKeywordSelector(options = {}) {
  const {
    maxGroups = Infinity,
    minScore = 1,
    skipResident = true,
    weights = {}
  } = options;

  const fieldWeights = {
    id: weights.id ?? 4,
    tags: weights.tags ?? 3.5,
    title: weights.title ?? 2.5,
    summary: weights.summary ?? 1.5
  };

  function keywordSelector({ query, catalog, maxGroups: callMaxGroups }) {
    const queryTokens = tokenizeForMatch(query);
    if (queryTokens.size === 0) {
      return {
        selectedIds: [],
        scores: {},
        reasoning: 'Query yielded no actionable match tokens; only resident layers will be loaded.'
      };
    }

    const candidates = [];
    const scores = {};

    for (let i = 0; i < catalog.entries.length; i += 1) {
      const entry = catalog.entries[i];
      if (skipResident && entry.resident) continue;

      const idMatch = scoreField(queryTokens, tokenizeForMatch(entry.id), fieldWeights.id);
      const tagMatch = scoreField(queryTokens, tokenizeForMatch(entry.tags.join(' ')), fieldWeights.tags);
      const titleMatch = scoreField(queryTokens, tokenizeForMatch(entry.title), fieldWeights.title);
      const summaryMatch = scoreField(queryTokens, tokenizeForMatch(entry.summary), fieldWeights.summary);

      const totalScore = Number(
        (idMatch.score + tagMatch.score + titleMatch.score + summaryMatch.score).toFixed(2)
      );

      if (totalScore >= minScore) {
        const matchedTerms = Array.from(
          new Set([
            ...idMatch.matched,
            ...tagMatch.matched,
            ...titleMatch.matched,
            ...summaryMatch.matched
          ])
        );
        scores[entry.id] = totalScore;
        candidates.push({
          id: entry.id,
          score: totalScore,
          priority: entry.priority,
          index: i,
          matchedTerms
        });
      }
    }

    candidates.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.index - b.index;
    });

    const limit = Math.min(maxGroups, callMaxGroups ?? Infinity);
    const chosen = Number.isFinite(limit) ? candidates.slice(0, Math.max(0, limit)) : candidates;
    const selectedIds = chosen.map((c) => c.id);

    const reasoning =
      chosen.length > 0
        ? chosen.map((c) => `${c.id} (score=${c.score}, matched=[${c.matchedTerms.join(', ')}])`).join('; ')
        : 'No catalog entry met minimum keyword score threshold.';

    return {
      selectedIds,
      scores,
      reasoning
    };
  }

  keywordSelector.selectorName = 'keyword-rule-selector';
  return keywordSelector;
}

const DEFAULT_LLM_SYSTEM_PROMPT = [
  'You are a Pass-1 directory router for a two-pass retrieval system.',
  'Read ONLY the lightweight knowledge directory and pick the smallest set of group IDs required to answer the user query.',
  'Do not invent group IDs. Resident groups are injected automatically unless explicitly needed.',
  'Respond strictly with valid JSON: {"selectedIds": ["group-id"], "reasoning": "brief reason"}.'
].join('\n');

/**
 * Parse an LLM Pass-1 routing response from an object, JSON string, or fenced JSON block.
 *
 * @param {unknown} rawResponse
 * @returns {{ selectedIds: string[], reasoning?: string }}
 */
export function parseSelectionResponse(rawResponse) {
  let parsed = rawResponse;

  if (typeof rawResponse === 'string') {
    const trimmed = rawResponse.trim();
    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidateJson = fencedMatch ? fencedMatch[1].trim() : trimmed;

    try {
      parsed = JSON.parse(candidateJson);
    } catch {
      const objectMatch = candidateJson.match(/\{[\s\S]*\}/);
      if (!objectMatch) {
        throw new Error(`Unable to parse LLM selector response as JSON: ${trimmed.slice(0, 120)}`);
      }
      try {
        parsed = JSON.parse(objectMatch[0]);
      } catch (err) {
        throw new Error(`Invalid JSON in LLM selector response: ${err.message}`);
      }
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('LLM selector response must resolve to a JSON object.');
  }

  const rawIds = parsed.selectedIds ?? parsed.selected_ids ?? parsed.groups;
  if (!Array.isArray(rawIds)) {
    throw new Error('LLM selector JSON must include a "selectedIds" array.');
  }

  const selectedIds = rawIds.filter((id) => typeof id === 'string').map((id) => id.trim()).filter(Boolean);
  const reasoning = typeof parsed.reasoning === 'string' ? parsed.reasoning.trim() : undefined;

  return { selectedIds, reasoning };
}

/**
 * Build a pluggable LLM selector adapter without binding to any vendor SDK.
 * Inject any `complete({ systemPrompt, userPrompt, query, catalogPrompt, entries })` async/sync function.
 *
 * @param {{
 *   complete: (payload: {
 *     systemPrompt: string,
 *     userPrompt: string,
 *     query: string,
 *     catalogPrompt: string,
 *     entries: ReadonlyArray<object>
 *   }) => Promise<unknown> | unknown,
 *   systemPrompt?: string,
 *   parseResponse?: (raw: unknown) => { selectedIds: string[], reasoning?: string },
 *   name?: string
 * }} options
 */
export function createLlmSelector(options) {
  if (!options || typeof options.complete !== 'function') {
    throw new TypeError('createLlmSelector requires a "complete" callback function.');
  }

  const {
    complete,
    systemPrompt = DEFAULT_LLM_SYSTEM_PROMPT,
    parseResponse = parseSelectionResponse,
    name = 'llm-selector'
  } = options;

  async function llmSelector({ query, catalog, maxGroups }) {
    const limitHint = Number.isFinite(maxGroups)
      ? `\nSelect at most ${maxGroups} group IDs.`
      : '';
    const userPrompt = `${catalog.promptText}\n\nUser Query: ${query}${limitHint}`;

    const rawResponse = await complete({
      systemPrompt,
      userPrompt,
      query,
      catalogPrompt: catalog.promptText,
      entries: catalog.entries
    });

    const parsed = parseResponse(rawResponse);
    return {
      selectedIds: parsed.selectedIds,
      reasoning: parsed.reasoning ?? 'Selected via LLM catalog router.',
      rawResponse
    };
  }

  llmSelector.selectorName = name;
  return llmSelector;
}

/**
 * Validate and sanitize any selector result against the catalog.
 * Deduplicates valid IDs, quarantines hallucinated/unknown IDs, and caps at `maxGroups`.
 *
 * @param {object} rawResult
 * @param {ReturnType<import('./catalog.mjs').buildCatalog>} catalog
 * @param {{ maxGroups?: number }} [options]
 */
export function normalizeSelection(rawResult, catalog, options = {}) {
  const { maxGroups = Infinity } = options;

  if (!rawResult || typeof rawResult !== 'object' || !Array.isArray(rawResult.selectedIds)) {
    throw new TypeError('Selector must return an object containing a "selectedIds" array.');
  }

  const selectedIds = [];
  const unknownIds = [];
  const seenValid = new Set();
  const seenUnknown = new Set();

  for (const rawId of rawResult.selectedIds) {
    if (typeof rawId !== 'string') continue;
    const id = rawId.trim();
    if (!id) continue;

    if (catalog.hasGroup(id)) {
      if (!seenValid.has(id)) {
        seenValid.add(id);
        selectedIds.push(id);
      }
    } else if (!seenUnknown.has(id)) {
      seenUnknown.add(id);
      unknownIds.push(id);
    }
  }

  const cappedIds = Number.isFinite(maxGroups)
    ? selectedIds.slice(0, Math.max(0, maxGroups))
    : selectedIds;

  return {
    selectedIds: cappedIds,
    unknownIds,
    reasoning: typeof rawResult.reasoning === 'string' ? rawResult.reasoning : '',
    scores: rawResult.scores && typeof rawResult.scores === 'object' ? rawResult.scores : undefined,
    rawResponse: rawResult.rawResponse
  };
}
