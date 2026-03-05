import { parseArgs } from 'util';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import type { EvalConfig } from './types.ts';
import { runEval } from './runner.ts';
import { generateReport } from './report/generator.ts';

const { values } = parseArgs({
  options: {
    specs: { type: 'string', default: 'all' },
    k: { type: 'string', default: '3' },
    model: { type: 'string', default: 'gpt-5.3-codex' },
    headless: { type: 'string', default: 'true' },
    output: { type: 'string', default: './output' },
  },
  strict: false,
});

const specsVal = String(values.specs ?? 'all');
const config: EvalConfig = {
  specs: specsVal === 'all' ? ['all'] : specsVal.split(','),
  k: parseInt(String(values.k ?? '3'), 10),
  model: String(values.model ?? 'gpt-5.3-codex'),
  headless: String(values.headless) !== 'false',
  viewport: { width: 1280, height: 800 },
  outputDir: String(values.output ?? './output'),
  timeout: 60000,
  temperatures: [0, 0.3, 0.7],
};

async function main() {
  console.log('Motion Spec Eval');
  console.log('='.repeat(50));

  const report = await runEval(config);

  // Save report
  const reportsDir = join(config.outputDir, 'reports');
  mkdirSync(reportsDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportHtmlPath = join(reportsDir, `report-${timestamp}.html`);
  const reportJsonPath = join(reportsDir, 'results.json');

  const html = generateReport(report);
  writeFileSync(reportHtmlPath, html);
  writeFileSync(reportJsonPath, JSON.stringify(report, null, 2));

  console.log('\n' + '='.repeat(50));
  console.log(`Overall Score: ${(report.overallScore * 100).toFixed(1)}%`);
  console.log(`pass@k: ${(report.overallPassAtK * 100).toFixed(1)}%`);
  console.log(`Report: ${reportHtmlPath}`);
  console.log(`Results: ${reportJsonPath}`);
}

main().catch((err) => {
  console.error('Eval failed:', err);
  process.exit(1);
});
