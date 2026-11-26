import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/catalog.mjs';
import {
  createKeywordSelector,
  createLlmSelector,
  normalizeSelection,
  parseSelectionResponse
} from '../src/select.mjs';
import { COFFEE_SHOP_KB } from '../examples/coffee-shop-kb.mjs';

describe('select.mjs', () => {
  const catalog = buildCatalog(COFFEE_SHOP_KB);

  it('matches relevant on-demand groups via weighted keyword rules', () => {
    const selector = createKeywordSelector();
    const result = selector({
      query: 'How do I fix a sour espresso shot with channeling on the grinder?',
      catalog
    });

    assert.equal(result.selectedIds[0], 'espresso-calibration');
    assert.ok(result.scores['espresso-calibration'] > 0);
    assert.ok(result.reasoning.includes('espresso-calibration'));
  });

  it('respects maxGroups, skips resident groups by default, and breaks ties by priority', () => {
    const tieCatalog = buildCatalog([
      { id: 'res-group', title: 'Steam Policy', summary: 'Steam safety rule.', tags: ['steam'], resident: true, content: 'R' },
      { id: 'low-prio', title: 'Steam Low', summary: 'Steam tip.', tags: ['steam'], priority: 20, content: 'L' },
      { id: 'high-prio', title: 'Steam High', summary: 'Steam tip.', tags: ['steam'], priority: 90, content: 'H' }
    ]);

    const selector = createKeywordSelector({ maxGroups: 1 });
    const result = selector({ query: 'steam tip', catalog: tieCatalog });

    assert.deepEqual(result.selectedIds, ['high-prio']);
  });

  it('supports CJK queries without whitespace using bigram/unigram matching', () => {
    const cjkCatalog = buildCatalog([
      {
        id: 'oat-milk-sop',
        title: '燕麦奶打发规范',
        summary: '控制蒸汽温度避免燕麦奶分层',
        tags: ['燕麦奶', '拉花'],
        content: '温度不超过56度'
      },
      {
        id: 'pos-guide',
        title: '收银退款流程',
        summary: '处理断网离线刷卡与退款',
        tags: ['收银', '退款'],
        content: '需要主管授权'
      }
    ]);

    const selector = createKeywordSelector();
    const result = selector({ query: '燕麦奶打发温度是多少', catalog: cjkCatalog });

    assert.equal(result.selectedIds[0], 'oat-milk-sop');
  });

  it('returns empty selection cleanly when query matches nothing', () => {
    const selector = createKeywordSelector();
    const result = selector({
      query: 'quantum cryptography satellite telemetry',
      catalog
    });

    assert.deepEqual(result.selectedIds, []);
    assert.match(result.reasoning, /No catalog entry/);
  });

  it('wires createLlmSelector cleanly without exposing raw group content and parses fenced JSON', async () => {
    let seenPayload = null;
    const llmSelector = createLlmSelector({
      async complete(payload) {
        seenPayload = payload;
        return 'Here is my choice:\n```json\n{"selectedIds": ["pour-over-recipes", "bean-inventory-roast-log"], "reasoning": "Filter brew + rest window"}\n```';
      }
    });

    const result = await llmSelector({
      query: 'How long should light Kenyan beans rest before V60?',
      catalog,
      maxGroups: 3
    });

    assert.ok(seenPayload);
    assert.ok(seenPayload.catalogPrompt.includes('[pour-over-recipes]'));
    assert.equal(seenPayload.catalogPrompt.includes('Step 1 Bloom'), false);
    assert.equal('content' in seenPayload.entries[0], false);
    assert.deepEqual(result.selectedIds, ['pour-over-recipes', 'bean-inventory-roast-log']);
    assert.equal(result.reasoning, 'Filter brew + rest window');
  });

  it('rejects malformed LLM JSON and quarantines hallucinated group IDs in normalizeSelection', () => {
    assert.throws(() => parseSelectionResponse('not json at all'), /Unable to parse LLM selector response/);
    assert.throws(() => parseSelectionResponse('{"reasoning": "missing array"}'), /"selectedIds" array/);

    const normalized = normalizeSelection(
      {
        selectedIds: ['espresso-calibration', 'hallucinated-id', 'espresso-calibration', 'pos-refund-sop'],
        reasoning: 'Selected relevant SOPs'
      },
      catalog,
      { maxGroups: 2 }
    );

    assert.deepEqual(normalized.selectedIds, ['espresso-calibration', 'pos-refund-sop']);
    assert.deepEqual(normalized.unknownIds, ['hallucinated-id']);
  });
});
