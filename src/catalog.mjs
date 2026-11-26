/**
 * Deterministic lightweight token estimator and catalog builder for
 * Directory-First Two-Pass Retrieval.
 */

const CJK_CHAR_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/g;

/**
 * Deterministic zero-dependency token estimator.
 * Approximates English/Latin text (~4 chars/token) and CJK text (~0.75 tokens/char).
 *
 * @param {string} text
 * @returns {number}
 */
export function estimateTokens(text) {
  if (!text) return 0;
  const str = String(text);
  if (str.length === 0) return 0;

  const cjkMatches = str.match(CJK_CHAR_RE);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjkCount = str.length - cjkCount;

  const estimated = Math.ceil(cjkCount * 0.75 + nonCjkCount / 4);
  return Math.max(1, estimated);
}

/**
 * Format a full knowledge group into its canonical Pass 2 injection block.
 * Shared across catalog sizing and budgeted fetching so accounting stays exact.
 *
 * @param {{ id: string, title: string, resident?: boolean, content: string }} group
 * @returns {string}
 */
export function formatGroupSection(group) {
  const badge = group.resident ? ' [RESIDENT]' : '';
  return `### [${group.id}] ${group.title}${badge}\n${group.content.trim()}`;
}

function assertNonEmptyString(value, fieldName, index) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`Knowledge group at index ${index} must define a non-empty string "${fieldName}".`);
  }
  return value.trim();
}

function normalizeTags(tags) {
  if (tags === undefined || tags === null) return [];
  if (!Array.isArray(tags)) {
    throw new TypeError('Knowledge group "tags" must be an array of strings when provided.');
  }
  const seen = new Set();
  const normalized = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') continue;
    const clean = tag.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      normalized.push(clean);
    }
  }
  return normalized;
}

/**
 * Format lightweight catalog entries (never full contents) for Pass 1 routing.
 *
 * @param {Array<object>} entries
 * @param {{ includeTags?: boolean, includePriority?: boolean }} [options]
 * @returns {string}
 */
export function formatCatalogForPrompt(entries, options = {}) {
  const { includeTags = true, includePriority = false } = options;
  const lines = [
    '# Knowledge Directory (Pass 1 Lightweight Catalog)',
    `Total groups: ${entries.length}. Select only group IDs needed to answer the query.`
  ];

  for (const entry of entries) {
    const flags = [];
    if (entry.resident) flags.push('RESIDENT');
    if (includePriority) flags.push(`P${entry.priority}`);
    const flagStr = flags.length > 0 ? ` [${flags.join(', ')}]` : '';
    const tagStr = includeTags && entry.tags.length > 0 ? ` | tags: ${entry.tags.join(', ')}` : '';
    lines.push(
      `- [${entry.id}] ${entry.title} (~${entry.estimatedTokens} tokens)${flagStr}: ${entry.summary}${tagStr}`
    );
  }

  return lines.join('\n');
}

/**
 * Build a directory-first catalog from raw knowledge groups.
 * Pass 1 components receive only `catalog.entries` and `catalog.promptText`,
 * keeping full group `content` isolated until Pass 2.
 *
 * @param {Array<object>} rawGroups
 * @param {{ tokenEstimator?: (text: string) => number, includeTags?: boolean, includePriority?: boolean }} [options]
 */
export function buildCatalog(rawGroups, options = {}) {
  if (!Array.isArray(rawGroups)) {
    throw new TypeError('buildCatalog expects an array of knowledge groups.');
  }

  const tokenEstimator = options.tokenEstimator ?? estimateTokens;
  if (typeof tokenEstimator !== 'function') {
    throw new TypeError('options.tokenEstimator must be a function.');
  }

  const seenIds = new Set();
  const groupMap = new Map();
  const entries = [];
  const fullSections = [];

  let totalContentTokens = 0;
  let residentCount = 0;

  rawGroups.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') {
      throw new TypeError(`Knowledge group at index ${index} must be an object.`);
    }

    const id = assertNonEmptyString(raw.id, 'id', index);
    if (seenIds.has(id)) {
      throw new Error(`Duplicate knowledge group id "${id}".`);
    }
    seenIds.add(id);

    const title = assertNonEmptyString(raw.title, 'title', index);
    const summary = assertNonEmptyString(raw.summary, 'summary', index);
    const content = assertNonEmptyString(raw.content, 'content', index);
    const resident = Boolean(raw.resident);

    let priority = resident ? 100 : 50;
    if (raw.priority !== undefined) {
      if (typeof raw.priority !== 'number' || !Number.isFinite(raw.priority)) {
        throw new TypeError(`Knowledge group "${id}" priority must be a finite number.`);
      }
      priority = raw.priority;
    }

    const tags = normalizeTags(raw.tags ?? raw.keywords);
    const estimatedTokens = tokenEstimator(content);
    const formattedSection = formatGroupSection({ id, title, resident, content });
    const sectionTokens = tokenEstimator(formattedSection);

    if (resident) residentCount += 1;
    totalContentTokens += estimatedTokens;
    fullSections.push(formattedSection);

    const normalizedGroup = Object.freeze({
      id,
      title,
      summary,
      tags: Object.freeze([...tags]),
      priority,
      resident,
      content,
      estimatedTokens,
      sectionTokens
    });
    groupMap.set(id, normalizedGroup);

    // Lightweight Pass 1 entry deliberately omits `content`.
    entries.push(
      Object.freeze({
        id,
        title,
        summary,
        tags: normalizedGroup.tags,
        priority,
        resident,
        estimatedTokens,
        sectionTokens
      })
    );
  });

  const frozenEntries = Object.freeze(entries);
  const promptText = formatCatalogForPrompt(frozenEntries, options);
  const catalogTokens = tokenEstimator(promptText);
  const totalJoinedTokens = fullSections.length > 0 ? tokenEstimator(fullSections.join('\n\n')) : 0;

  return Object.freeze({
    entries: frozenEntries,
    promptText,
    stats: Object.freeze({
      groupCount: frozenEntries.length,
      residentCount,
      onDemandCount: frozenEntries.length - residentCount,
      catalogTokens,
      totalContentTokens,
      totalJoinedTokens
    }),
    getGroup(id) {
      return groupMap.get(id);
    },
    hasGroup(id) {
      return groupMap.has(id);
    }
  });
}
