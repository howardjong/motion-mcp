import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'fs';
import { join } from 'path';
import type {
  EvalConfig,
  EvalReport,
  MotionSpec,
  AttemptResult,
  SpecResult,
  CheckResult,
} from './types.ts';
import { buildPrompt } from './prompt/template.ts';
import { callLLM } from './llm/client.ts';
import { renderGeneration } from './harness/renderer.ts';
import { driveToState, cleanupState } from './harness/state-driver.ts';
import { extractProbeValue } from './harness/extractor.ts';
import { captureStateScreenshots } from './harness/screenshot.ts';
import { runCheck } from './assertion/engine.ts';
import { getDifficulty, scoreAttempt, scoreSpec, scoreOverall } from './scoring/scorer.ts';

function loadSpecs(config: EvalConfig): MotionSpec[] {
  const specsDir = join(process.cwd(), '..', 'motion-specs', 'specs');
  const allFiles = readdirSync(specsDir).filter((f) => f.endsWith('.json'));
  const allSpecs: MotionSpec[] = allFiles.map((f) =>
    JSON.parse(readFileSync(join(specsDir, f), 'utf-8'))
  );

  if (config.specs[0] === 'all') {
    return allSpecs;
  }

  return allSpecs.filter((s) => config.specs.includes(s.id));
}

async function runAttempt(
  spec: MotionSpec,
  attemptIndex: number,
  temperature: number,
  config: EvalConfig
): Promise<AttemptResult> {
  const startTime = Date.now();
  const generationsDir = join(config.outputDir, 'generations');
  const screenshotsDir = join(config.outputDir, 'screenshots');
  mkdirSync(generationsDir, { recursive: true });

  // Generate HTML from LLM
  console.log(`  Attempt ${attemptIndex + 1} (temp=${temperature})...`);
  const prompt = buildPrompt(spec);
  let html: string;
  try {
    html = await callLLM(config.model, prompt, temperature);
  } catch (err) {
    console.error(`  LLM call failed:`, err);
    return {
      specId: spec.id,
      attemptIndex,
      temperature,
      generatedHtml: '',
      renderSuccess: false,
      checks: [],
      passCount: 0,
      totalChecks: spec.acceptance.checks.length,
      score: 0,
      screenshots: {},
      consoleErrors: [`LLM call failed: ${err}`],
      durationMs: Date.now() - startTime,
    };
  }

  // Save generated HTML
  const safeId = spec.id.replace(/\./g, '-');
  const htmlPath = join(generationsDir, `${safeId}-attempt${attemptIndex}.html`);
  writeFileSync(htmlPath, html);

  // Render in headless browser
  const browser = await chromium.launch({ headless: config.headless });
  let renderSuccess = true;
  const checks: CheckResult[] = [];
  let screenshots: Record<string, string> = {};
  let consoleErrors: string[] = [];

  try {
    const { page, consoleErrors: errors } = await renderGeneration(
      browser,
      htmlPath,
      config.viewport
    );
    consoleErrors = errors;

    // Run acceptance checks
    for (const check of spec.acceptance.checks) {
      const state = check.assert.state || 'idle';

      try {
        if (check.assert.op === 'changes') {
          // Two-measurement assertion
          await driveToState(page, spec, 'idle');
          const before = await extractProbeValue(page, check.probe);
          await driveToState(page, spec, state);
          const after = await extractProbeValue(page, check.probe);
          const delta = Math.abs(Number(after) - Number(before));
          const actual = delta > 0.1 ? 'changed' : 'unchanged';
          const result = runCheck(check, actual, spec);
          checks.push(result);
        } else if (state === 'siblingDeemphasis') {
          // Special: hover row[0], probe row[1]
          await driveToState(page, spec, state);
          const actual = await extractProbeValue(page, check.probe, 1);
          const result = runCheck(check, actual, spec);
          checks.push(result);
        } else {
          await driveToState(page, spec, state);
          const actual = await extractProbeValue(page, check.probe);
          const result = runCheck(check, actual, spec);
          checks.push(result);
        }
      } catch (err) {
        checks.push({
          checkId: check.id,
          passed: false,
          expected: String(check.assert.value),
          actual: `Error: ${err}`,
          state,
          message: `Extraction failed: ${err}`,
        });
      }

      await cleanupState(page, state);
      await driveToState(page, spec, 'idle');
    }

    // Capture screenshots
    try {
      const shotDir = join(screenshotsDir, safeId, `attempt${attemptIndex}`);
      screenshots = await captureStateScreenshots(page, spec, shotDir);
    } catch (err) {
      console.error(`  Screenshot capture failed:`, err);
    }
  } catch (err) {
    renderSuccess = false;
    consoleErrors.push(`Render failed: ${err}`);
  } finally {
    await browser.close();
  }

  const passCount = checks.filter((c) => c.passed).length;
  const score = scoreAttempt(checks);

  console.log(`  Score: ${(score * 100).toFixed(1)}% (${passCount}/${checks.length} checks)`);

  return {
    specId: spec.id,
    attemptIndex,
    temperature,
    generatedHtml: htmlPath,
    renderSuccess,
    checks,
    passCount,
    totalChecks: checks.length,
    score,
    screenshots,
    consoleErrors,
    durationMs: Date.now() - startTime,
  };
}

export async function runEval(config: EvalConfig): Promise<EvalReport> {
  const specs = loadSpecs(config);
  console.log(`Running eval: ${specs.length} specs, k=${config.k}, model=${config.model}`);

  const specResults: SpecResult[] = [];

  for (const spec of specs) {
    console.log(`\nSpec: ${spec.id} (difficulty ${getDifficulty(spec.id)})`);
    const attempts: AttemptResult[] = [];

    for (let i = 0; i < config.k; i++) {
      const temperature = config.temperatures[i % config.temperatures.length];
      const attempt = await runAttempt(spec, i, temperature, config);
      attempts.push(attempt);
    }

    const result: SpecResult = {
      specId: spec.id,
      difficulty: getDifficulty(spec.id),
      bestScore: 0,
      avgScore: 0,
      passAtK: 0,
      allChecksPassed: false,
      attempts,
    };

    const scores = scoreSpec(result);
    result.bestScore = scores.bestScore;
    result.avgScore = scores.avgScore;
    result.passAtK = scores.passAtK;
    result.allChecksPassed = scores.bestScore === 1;

    specResults.push(result);
  }

  const overall = scoreOverall(specResults);

  return {
    timestamp: new Date().toISOString(),
    config,
    specResults,
    overallScore: overall.overallScore,
    overallPassAtK: overall.overallPassAtK,
  };
}
