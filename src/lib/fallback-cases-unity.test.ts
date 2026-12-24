import assert from 'node:assert/strict';
import test from 'node:test';
import { FALLBACK_CASES_UNITY } from './fallback-cases-unity';
import { EvidenceCardSchema } from '@/src/types/game';

test('Unity curated chronicles use valid evidence categories and shapes', () => {
  assert.ok(FALLBACK_CASES_UNITY.length >= 6);
  for (const scenario of FALLBACK_CASES_UNITY) {
    for (const evidence of scenario.evidence) {
      const parsed = EvidenceCardSchema.safeParse(evidence);
      assert.equal(
        parsed.success,
        true,
        `Invalid evidence category or payload in ${scenario.id} / ${evidence.id}: ${JSON.stringify(parsed.success ? {} : parsed.error.issues)}`
      );
    }
  }
});
