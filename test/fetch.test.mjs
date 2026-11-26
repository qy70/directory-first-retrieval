import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, estimateTokens } from '../src/catalog.mjs';
import { fetchBudgetedGroups } from '../src/fetch.mjs';

function makeTestCatalog() {
  return buildCatalog([
    {
      id: 'resident-policy',
      title: 'Always-On Policy',
      summary: 'Mandatory guardrails.',
      resident: true,
      priority: 100,
      content: 'Rule A: Always disclose allergen cross-contact risk before serving.'
    },
    {
      id: 'low-prio-notes',
      title: 'Low Priority Trivia',
      summary: 'Background context.',
      priority: 20,
      content: Array.from({ length: 12 }, (_, i) => `Low priority detail line ${i + 1} with filler words.`).join('\n')
    },
    {
      id: 'high-prio-sop',
      title: 'High Priority SOP',
      summary: 'Critical recovery procedure.',
      priority: 90,
      content: Array.from({ length: 8 }, (_, i) => `Critical step ${i + 1}: verify payment terminal status and receipt.`).join('\n')
    },
    {
      id: 'medium-prio-guide',
      title: 'Medium Priority Guide',
      summary: 'Standard brew recipe.',
      priority: 60,
      content: Array.from({ length: 10 }, (_, i) => `Brew parameter ${i + 1}: maintain water temperature and weight.`).join('\n')
    }
  ]);
}

describe('fetch.mjs', () => {
  const catalog = makeTestCatalog();

  it('always injects resident groups first even when Pass-1 selector omits them', () => {
    const res = fetchBudgetedGroups({
      catalog,
      selectedIds: ['medium-prio-guide'],
      contextWindowTokens: 4096,
      budgetRatio: 0.7
    });

    assert.equal(res.loadedGroups[0].id, 'resident-policy');
    assert.equal(res.loadedGroups[0].resident, true);
    assert.equal(res.loadedGroups[1].id, 'medium-prio-guide');
    assert.ok(res.contextText.includes('Rule A: Always disclose allergen'));
  });

  it('enforces the default 70% context budget ceiling accurately', () => {
    const contextWindowTokens = 1000;
    const res = fetchBudgetedGroups({
      catalog,
      selectedIds: ['low-prio-notes', 'high-prio-sop', 'medium-prio-guide'],
      contextWindowTokens
    });

    assert.equal(res.budget.budgetRatio, 0.7);
    assert.equal(res.budget.effectiveBudgetTokens, 700);
    assert.ok(res.budget.usedTokens <= 700);
    assert.equal(estimateTokens(res.contextText), res.budget.usedTokens);
  });

  it('loads selected groups in descending priority order and reports overflow truncation/drops', () => {
    // Give enough budget for resident + high-prio-sop + partial medium-prio-guide, forcing low-prio-notes drop.
    const residentCost = catalog.getGroup('resident-policy').sectionTokens;
    const highCost = catalog.getGroup('high-prio-sop').sectionTokens;
    const tightMaxBudget = residentCost + highCost + 70;

    const res = fetchBudgetedGroups({
      catalog,
      selectedIds: ['low-prio-notes', 'medium-prio-guide', 'high-prio-sop'],
      maxBudgetTokens: tightMaxBudget,
      allowPartial: true
    });

    assert.equal(res.loadedGroups[0].id, 'resident-policy');
    assert.equal(res.loadedGroups[1].id, 'high-prio-sop');
    assert.equal(res.loadedGroups[1].status, 'loaded');

    const med = res.loadedGroups.find((g) => g.id === 'medium-prio-guide');
    assert.ok(med);
    assert.equal(med.status, 'truncated');
    assert.ok(med.content.includes('[...truncated due to context budget]'));

    assert.equal(res.droppedGroups.length, 1);
    assert.equal(res.droppedGroups[0].id, 'low-prio-notes');
    assert.equal(res.droppedGroups[0].reason, 'budget_exceeded');
    assert.equal(res.budget.overflowed, true);
    assert.equal(res.budget.truncatedCount, 1);
    assert.equal(res.budget.droppedCount, 1);
    assert.ok(res.budget.usedTokens <= tightMaxBudget);
  });

  it('drops overflowing groups completely without partial slices when allowPartial is false', () => {
    const residentCost = catalog.getGroup('resident-policy').sectionTokens;
    const highCost = catalog.getGroup('high-prio-sop').sectionTokens;

    const res = fetchBudgetedGroups({
      catalog,
      selectedIds: ['high-prio-sop', 'medium-prio-guide'],
      maxBudgetTokens: residentCost + highCost + 45,
      allowPartial: false
    });

    assert.deepEqual(
      res.loadedGroups.map((g) => g.id),
      ['resident-policy', 'high-prio-sop']
    );
    assert.deepEqual(
      res.droppedGroups.map((g) => g.id),
      ['medium-prio-guide']
    );
    assert.equal(res.budget.truncatedCount, 0);
  });

  it('stays within zero or sub-resident budgets without crashing or overflowing', () => {
    const zeroBudget = fetchBudgetedGroups({
      catalog,
      selectedIds: ['high-prio-sop'],
      contextWindowTokens: 500,
      reservedTokens: 600
    });

    assert.equal(zeroBudget.budget.effectiveBudgetTokens, 0);
    assert.equal(zeroBudget.budget.usedTokens, 0);
    assert.equal(zeroBudget.loadedGroups.length, 0);
    assert.equal(zeroBudget.droppedGroups.length, 2);
    assert.equal(zeroBudget.contextText, '');
  });
});
