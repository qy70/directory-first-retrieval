# Directory-First Two-Pass Retrieval

[English](README.md) | [简体中文](README.zh-CN.md)

A zero-dependency Node.js (ESM) reference implementation of **Directory-First Two-Pass Retrieval**—an interpretable alternative to naive prompt stuffing and blind chunk-level RAG for structured agent knowledge bases.

Instead of dumping an entire knowledge base into every prompt or slicing documents into arbitrary embedding chunks, the pipeline splits retrieval into two clean boundaries:
1. **Pass 1 (Catalog Routing):** The selector sees *only* a lightweight directory index (group ID, title, one-line summary, tags, and token estimate) and decides which knowledge groups are needed.
2. **Pass 2 (Deterministic Budgeted Fetch):** A deterministic fetcher loads all `resident` policy layers first, pulls selected full-text groups in priority order, enforces a strict context budget ceiling (default `70%` of the context window), and truncates or drops overflow with an explicit audit trace.

---

## Why Not Naive Prompt Stuffing or Blind Vector RAG?

| Approach | Context Waste | Structural Integrity | Debuggability | Predictable Budget |
|---|---|---|---|---|
| **Naive Prompt Stuffing** | Severe — pays for irrelevant groups on every turn | Preserved | High | Fragile as corpus grows |
| **Blind Vector / Chunk RAG** | Moderate — top-k chunks often miss surrounding context | Broken across mid-paragraph cuts | Opaque cosine similarity scores | Hard to guarantee resident rules |
| **Directory-First Two-Pass** | Minimal — Pass 1 sees ~15–30% catalog; Pass 2 pulls exact hits | Preserved at logical group boundaries | Complete per-group trace & reason | Hard deterministic ceiling + priority queue |

- **Why not stuff everything into the prompt?** Every unrelated procedure competes for model attention ("lost in the middle"), drives up latency, and burns tokens linearly as the knowledge base expands.
- **Why not blind embedding chunking?** Operational SOPs, policies, and recipes are naturally authored in coherent sections. Splitting them by fixed character windows severs preconditions from steps, while semantic top-*k* retrieval easily drops mandatory guardrails or selects redundant overlap.

---

## Architecture

```text
User Query
    │
    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ PASS 1: Lightweight Catalog Routing (Zero Full-Text Exposure)           │
│                                                                         │
│   Catalog Index Only ──► [ Selector Interface ]                         │
│   • id, title, summary     • Default: createKeywordSelector()           │
│   • tags, token estimate   • Pluggable: createLlmSelector({ complete }) │
│   • [RESIDENT] badge       • Output: { selectedIds, reasoning }         │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ selectedIds
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ PASS 2: Deterministic Budgeted Fetch (Hard Ceiling: e.g. 70% Window)    │
│                                                                         │
│   1. Pin all `resident: true` groups first (priority descending)        │
│   2. Enqueue validated `selectedIds` (priority descending)              │
│   3. Load full group sections until reaching `effectiveBudgetTokens`    │
│   4. Boundary-snap truncation or clean drop + quarantine unknown IDs    │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
   { contextText, loadedGroups, droppedGroups, metrics, trace }
```

---

## Repository Structure

```text
.
├── src/
│   ├── catalog.mjs         # Token estimator, catalog builder, Pass-1 prompt formatter
│   ├── select.mjs          # Deterministic keyword selector, LLM adapter & sanitizer
│   ├── fetch.mjs           # Resident pinning, priority queue & strict budget enforcer
│   ├── pipeline.mjs        # End-to-end two-pass orchestrator & trace summary formatter
│   └── index.mjs           # Public ESM entrypoint
├── examples/
│   ├── coffee-shop-kb.mjs  # Synthetic 11-group cafe operations knowledge base
│   └── demo.mjs            # 3-scenario walkthrough (standard, tight budget, LLM router)
├── test/
│   ├── catalog.test.mjs
│   ├── select.test.mjs
│   ├── fetch.test.mjs
│   └── pipeline.test.mjs
├── package.json
├── README.md
├── README.zh-CN.md
└── LICENSE
```

---

## Quick Start

Requires **Node.js >= 18** with zero external dependencies.

```bash
# Run the 20-case node:test suite
npm test

# Run the interactive coffee-shop knowledge base demo
npm run demo
```

### Sample Demo Output (Synthetic 11-Group Store KB)

On the bundled 11-group knowledge base (`2,164` tokens full corpus vs `659` tokens Pass-1 catalog):

- **Standard query (70% of 4,096 ctx = 2,867t budget):**
  - Loads resident guardrails + 3 matched SOPs (`789` tokens injected in Pass 2).
  - **63.5% Pass-2 context reduction** (`33.1%` net end-to-end reduction even when counting the Pass-1 catalog).
- **Tight budget (`1,000` ctx * 0.70 = `700`t budget):**
  - Pins `store-guardrails` (`165t`), loads P85 groups (`allergen-dietary-matrix`, `pos-refund-sop`), safely truncates P80 (`milk-steaming-plant-based` at `93t`), and drops P70 (`loyalty-app-troubleshooting`) with `usedTokens: 699 / 700`.

---

## Design Trade-Offs

1. **Structural Isolation Over Prompt Trust:** `buildCatalog()` constructs frozen Pass-1 `entries` that deliberately omit `content`. Pass-1 selectors are physically unable to leak or overfit on raw body text.
2. **Resident Layer Decoupling:** The default keyword selector skips `resident` entries so they never consume `maxGroups` slots; Pass 2 always injects resident policies first regardless of selector output.
3. **Priority-Ordered Budget Enforcement Over FIFO:** When Pass 1 selects more groups than the 70% ceiling permits, Pass 2 sorts candidates by explicit `priority` rather than arbitrary insertion order, preserving high-stakes guardrails and SOPs.
4. **Zero-Dependency Token Accounting:** Built-in `estimateTokens()` handles both Latin prose and CJK text deterministically using the exact same `formatGroupSection()` helper used during assembly, preventing off-by-one budget drift. Custom tokenizers (e.g., `tiktoken`) can be injected via `tokenEstimator`.
5. **Pluggable Selector Contract:** Ships with a fast, deterministic `createKeywordSelector()` for zero-latency/offline runs alongside `createLlmSelector({ complete })` to plug in any chat-completion model without vendor lock-in.

---

## Programmatic Usage & LLM Selector Adapter

```js
import {
  buildCatalog,
  createLlmSelector,
  runRetrievalPipeline
} from 'directory-first-retrieval';

const catalog = buildCatalog(groups);

const llmSelector = createLlmSelector({
  name: 'custom-llm-router',
  async complete({ systemPrompt, userPrompt }) {
    // Call any OpenAI / Anthropic / DeepSeek / local Ollama endpoint here.
    // Must return JSON (or fenced JSON) containing { "selectedIds": [...] }.
    return JSON.stringify({
      selectedIds: ['espresso-calibration'],
      reasoning: 'Query asks about espresso extraction time.'
    });
  }
});

const result = await runRetrievalPipeline({
  query: 'How do I fix a sour 19-second espresso shot?',
  catalog,
  selector: llmSelector,
  contextWindowTokens: 8192,
  budgetRatio: 0.7
});

console.log(result.contextText);
console.log(result.trace);
```

---

## Ideal Use Cases & Scope Boundaries

**Where this pattern excels:**
- Agent system prompts, operational runbooks, SOPs, product manuals, and topic knowledge bases organized into **10–200 coherent logical groups**.
- Workloads that require **hard safety/policy guarantees** (`resident` layers), **explainable routing traces**, and **strict token-budget governance**.
- Multi-model or cost-sensitive pipelines where a lightweight router (deterministic rules or a fast small model) selects context for a downstream reasoning model.

**Scope boundaries to keep in mind:**
- This pattern relies on well-authored group titles and one-line summaries; poorly summarized directories degrade Pass-1 recall.
- Two-pass LLM routing adds one fast routing step when using `createLlmSelector` (zero extra network round-trips when using `createKeywordSelector`).
- For massive unstructured corpora (tens of thousands of raw documents without curated group metadata), pair a first-stage search index or hierarchical catalog sharding ahead of Pass 2 fetching.

---

## License

MIT © [Qianyu (Jiahua Wang)](https://ssrqy.cn/en/projects/ta/)
