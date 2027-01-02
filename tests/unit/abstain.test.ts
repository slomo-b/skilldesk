import assert from "node:assert/strict";
import { test } from "node:test";

import { ABSTAIN_GUARD, shouldAbstainLowEvidence } from "../../src/lib/abstain";

test("low-confidence low-evidence review candidates abstain", () => {
  // Typical no-match task: confidence 0.23, retrieval 0.13, 3 matched terms, 0 concepts
  assert.equal(
    shouldAbstainLowEvidence({ confidence: 0.23, retrievalScore: 0.13, matchedTerms: 3, matchedConcepts: 0 }),
    true,
  );
  // Boundary: strictly below thresholds on confidence and retrieval, at most on counts
  assert.equal(
    shouldAbstainLowEvidence({
      confidence: ABSTAIN_GUARD.maxConfidence - 0.001,
      retrievalScore: ABSTAIN_GUARD.maxRetrievalScore - 0.001,
      matchedTerms: ABSTAIN_GUARD.maxMatchedTerms,
      matchedConcepts: ABSTAIN_GUARD.maxMatchedConcepts,
    }),
    true,
  );
});

test("stronger evidence keeps a review decision", () => {
  // Enough lexical evidence
  assert.equal(
    shouldAbstainLowEvidence({ confidence: 0.25, retrievalScore: 0.25, matchedTerms: 2, matchedConcepts: 1 }),
    false,
  );
  // Enough matched terms
  assert.equal(
    shouldAbstainLowEvidence({ confidence: 0.25, retrievalScore: 0.15, matchedTerms: 5, matchedConcepts: 0 }),
    false,
  );
  // Enough concepts
  assert.equal(
    shouldAbstainLowEvidence({ confidence: 0.25, retrievalScore: 0.15, matchedTerms: 1, matchedConcepts: 2 }),
    false,
  );
  // Confidence above the guard window (normal review)
  assert.equal(
    shouldAbstainLowEvidence({ confidence: 0.31, retrievalScore: 0.1, matchedTerms: 1, matchedConcepts: 0 }),
    false,
  );
});
