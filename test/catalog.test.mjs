import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCatalog,
  estimateTokens,
  formatCatalogForPrompt
} from '../src/catalog.mjs';
import { COFFEE_SHOP_KB } from '../examples/coffee-shop-kb.mjs';

describe('catalog.mjs', () => {
  it('estimates tokens deterministically for empty, Latin, and CJK text', () => {
    assert.equal(estimateTokens(''), 0);
    assert.equal(estimateTokens(null), 0);
    assert.equal(estimateTokens('abcd'), 1);
    assert.equal(estimateTokens('a'.repeat(40)), 10);
    // 8 CJK chars * 0.75 = 6 tokens
    assert.equal(estimateTokens('浓缩咖啡萃取参数'), 6);
  });

  it('isolates full content from Pass-1 catalog entries and calculates corpus overhead', () => {
    const catalog = buildCatalog(COFFEE_SHOP_KB);

    assert.equal(catalog.stats.groupCount, COFFEE_SHOP_KB.length);
    assert.equal(catalog.stats.residentCount, 1);
    assert.equal(catalog.stats.onDemandCount, COFFEE_SHOP_KB.length - 1);
    assert.ok(catalog.stats.catalogTokens < catalog.stats.totalJoinedTokens * 0.35);

    for (const entry of catalog.entries) {
      assert.equal('content' in entry, false);
      assert.ok(entry.estimatedTokens > 0);
      assert.ok(entry.sectionTokens >= entry.estimatedTokens);
    }

    const rawEspresso = catalog.getGroup('espresso-calibration');
    assert.ok(rawEspresso.content.includes('Dry Dose'));
  });

  it('rejects duplicate IDs, non-array inputs, and missing required fields', () => {
    assert.throws(() => buildCatalog('not-an-array'), TypeError);

    assert.throws(
      () =>
        buildCatalog([
          { id: 'dup', title: 'A', summary: 'One', content: 'Body A' },
          { id: 'dup', title: 'B', summary: 'Two', content: 'Body B' }
        ]),
      /Duplicate knowledge group id "dup"/
    );

    assert.throws(
      () => buildCatalog([{ id: 'only-id', title: 'Title', summary: 'Sum', content: '   ' }]),
      /non-empty string "content"/
    );
  });

  it('normalizes tags case-insensitively and assigns resident/default priorities', () => {
    const catalog = buildCatalog([
      {
        id: 'policy',
        title: 'Store Guardrails',
        summary: 'Core safety rules.',
        tags: ['Safety', 'safety', 'Policy'],
        resident: true,
        content: 'Always sanitize tools.'
      },
      {
        id: 'brewing',
        title: 'Filter Brew',
        summary: 'V60 instructions.',
        content: 'Use 94C water.'
      }
    ]);

    const policyEntry = catalog.entries.find((e) => e.id === 'policy');
    const brewingEntry = catalog.entries.find((e) => e.id === 'brewing');

    assert.deepEqual(policyEntry.tags, ['Safety', 'Policy']);
    assert.equal(policyEntry.priority, 100);
    assert.equal(brewingEntry.priority, 50);
    assert.equal(brewingEntry.resident, false);
  });

  it('formats Pass-1 prompt text with resident flags and zero content leakage', () => {
    const secretMarker = 'SECRET_RECIPE_CONTENT_SHOULD_NOT_APPEAR_IN_CATALOG';
    const catalog = buildCatalog([
      {
        id: 'resident-core',
        title: 'Core Policy',
        summary: 'Always applied store policy.',
        resident: true,
        content: secretMarker
      }
    ]);

    const formatted = formatCatalogForPrompt(catalog.entries, { includePriority: true });
    assert.ok(formatted.includes('[resident-core]'));
    assert.ok(formatted.includes('[RESIDENT, P100]'));
    assert.equal(formatted.includes(secretMarker), false);
  });
});
