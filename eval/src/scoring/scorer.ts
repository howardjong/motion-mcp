import type { CheckResult, SpecResult } from '../types.ts';

const DIFFICULTY_MAP: Record<string, number> = {
  'primitive.fadeHover': 1,
  'primitive.pressFeedback': 2,
  'primitive.tiltRevealEdge': 3,
  'primitive.tiltRevealEdgeSpotlight': 4,
  'primitive.tiltSnapActive': 5,
  'primitive.tiltCounterTiltChild': 6,
  'site.vanholtz.projectRowTilt3D': 7,
  'primitive.tiltParallaxPointer': 8,
};

export function getDifficulty(specId: string): number {
  return DIFFICULTY_MAP[specId] ?? 5;
}

export function scoreAttempt(checks: CheckResult[]): number {
  if (checks.length === 0) return 0;
  const passed = checks.filter((c) => c.passed).length;
  return passed / checks.length;
}

export function scoreSpec(results: SpecResult): {
  bestScore: number;
  avgScore: number;
  passAtK: number;
} {
  const scores = results.attempts.map((a) => a.score);
  const bestScore = Math.max(...scores);
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const passAtK = scores.some((s) => s === 1) ? 1 : 0;

  return { bestScore, avgScore, passAtK };
}

export function scoreOverall(specResults: SpecResult[]): {
  overallScore: number;
  overallPassAtK: number;
} {
  if (specResults.length === 0) return { overallScore: 0, overallPassAtK: 0 };

  // Difficulty-weighted average of best scores
  let weightedSum = 0;
  let totalWeight = 0;
  let passCount = 0;

  for (const result of specResults) {
    const weight = result.difficulty;
    weightedSum += result.bestScore * weight;
    totalWeight += weight;
    if (result.passAtK) passCount++;
  }

  return {
    overallScore: totalWeight > 0 ? weightedSum / totalWeight : 0,
    overallPassAtK: passCount / specResults.length,
  };
}
