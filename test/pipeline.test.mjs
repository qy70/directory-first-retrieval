import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createKeywordSelector,
  createLlmSelector,
  formatTraceSummary,
  runRetrievalPipeline
} from '../src/index.mjs';
import { COFFEE_SHOP_KB } from '../examples/coffee-shop-kb.mjs';

describe('pipeline.mjs', () => {
  it('runs end-to-end two-pass retrieval and keeps raw content hidden during Pass 1', async () => {
    let sawContentInPass1 = false;

    const spySelector = ({ query, catalog }) => {
      for (const entry of catalog.entries) {
        if ('content' in entry) sawContentInPass1 = true;
      }
      return createKeywordSelector({ maxGroups: 2 })({ query, catalog });
    };

    const result = await runRetrievalPipeline({
      query: 'How do I backflush the espresso machine at closing?',
      groups: COFFEE_SHOP_KB,
      selector: spySelector
    });

    assert.equal(sawContentInPass1, false);
    assert.ok(result.selection.selectedIds.includes('equipment-daily-cleaning'));
    assert.equal(result.fetch.loadedGroups[0].id, 'store-guardrails');
    assert.ok(result.contextText.includes('blind basket'));
    assert.equal(result.trace.pass1.catalogGroupCount, COFFEE_SHOP_KB.length);
  });

  it('computes mathematically consistent Naive Stuffing vs Two-Pass token savings', async () => {
    const result = await runRetrievalPipeline({
      query: 'What is the Hario V60 bloom time and water temperature?',
      groups: COFFEE_SHOP_KB,
      selector: createKeywordSelector({ maxGroups: 1 }),
      contextWindowTokens: 8192,
      budgetRatio: 0.7
    });

    const { metrics } = result;
    assert.equal(
      metrics.combinedTwoPassTokens,
      metrics.pass1CatalogTokens + metrics.pass2ContextTokens
    );
    assert.equal(
      metrics.contextTokensSaved,
      metrics.fullCorpusTokens - metrics.pass2ContextTokens
    );
    assert.ok(metrics.contextSavingsRatio > 0.6);
    assert.ok(metrics.endToEndSavingsRatio > 0.5);
  });

  it('supports async LLM selector routing and produces a formatted trace summary', async () => {
    const llmSelector = createLlmSelector({
      name: 'test-llm-router',
      async complete() {
        return JSON.stringify({
          selectedIds: ['loyalty-app-troubleshooting'],
          reasoning: 'Guest has an expired QR token in the loyalty app.'
        });
      }
    });

    const result = await runRetrievalPipeline({
      query: 'Guest says loyalty QR code expired at checkout.',
      groups: COFFEE_SHOP_KB,
      selector: llmSelector
    });

    assert.equal(result.trace.pass1.selectorName, 'test-llm-router');
    assert.deepEqual(result.trace.pass1.selectedIds, ['loyalty-app-troubleshooting']);
    assert.ok(result.contextText.includes('Dynamic member QR codes expire every 120 seconds'));

    const summary = formatTraceSummary(result);
    assert.ok(summary.includes('Pass 1 (test-llm-router)'));
    assert.ok(summary.includes('Token Comparison:'));
  });

  it('caps Pass 1 selections with maxSelectedGroups and enforces tight budgetRatio in Pass 2', async () => {
    const result = await runRetrievalPipeline({
      query: 'espresso grinder milk oat allergy pastry refund pos loyalty',
      groups: COFFEE_SHOP_KB,
      maxSelectedGroups: 3,
      contextWindowTokens: 700,
      budgetRatio: 0.7
    });

    assert.ok(result.selection.selectedIds.length <= 3);
    assert.equal(result.fetch.budget.effectiveBudgetTokens, 490);
    assert.ok(result.fetch.budget.usedTokens <= 490);
    assert.equal(result.trace.pass2.loadedGroups[0].id, 'store-guardrails');
    assert.equal(result.trace.pass2.overflowed, true);
  });
});
