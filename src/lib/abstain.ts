/**
 * Evidence-gated abstention.
 *
 * The calibrated confidence alone lets out-of-domain requests slip into
 * `review`: in the release evaluation all no-match false accepts were produced
 * by `review` decisions with confidence 0.21-0.42. A low-confidence review is
 * only useful when the candidate has even basic lexical/concept evidence;
 * otherwise the request is better returned as `no_match` so the agent refines
 * the task instead of applying an unrelated skill.
 *
 * Thresholds were chosen on the dev slices of the routing and no-match
 * benchmarks by trading false accepts against lost review coverage: the rule
 * catches ~20/26 no-match tasks while converting only low-accuracy review
 * cases (top-1 accuracy of converted tasks was ~20%).
 */
export interface AbstainEvidence {
  confidence: number;
  retrievalScore: number;
  matchedTerms: number;
  matchedConcepts: number;
}

export const ABSTAIN_GUARD = Object.freeze({
  maxConfidence: 0.3,
  maxRetrievalScore: 0.2,
  maxMatchedTerms: 3,
  maxMatchedConcepts: 1,
});

export function shouldAbstainLowEvidence(evidence: AbstainEvidence): boolean {
  return (
    evidence.confidence < ABSTAIN_GUARD.maxConfidence &&
    evidence.retrievalScore < ABSTAIN_GUARD.maxRetrievalScore &&
    evidence.matchedTerms <= ABSTAIN_GUARD.maxMatchedTerms &&
    evidence.matchedConcepts <= ABSTAIN_GUARD.maxMatchedConcepts
  );
}
