import type { EvalReport } from '../types.ts';
import { readFileSync } from 'fs';

export function generateReport(report: EvalReport): string {
  const scorePercent = (report.overallScore * 100).toFixed(1);
  const passAtKPercent = (report.overallPassAtK * 100).toFixed(1);

  const specSections = report.specResults.map((sr) => {
    const bestPercent = (sr.bestScore * 100).toFixed(1);
    const avgPercent = (sr.avgScore * 100).toFixed(1);
    const statusIcon = sr.allChecksPassed ? '&#x2705;' : sr.bestScore > 0 ? '&#x26A0;' : '&#x274C;';

    const attemptRows = sr.attempts.map((attempt, i) => {
      const checkRows = attempt.checks.map((c) => {
        const icon = c.passed ? '&#x2705;' : '&#x274C;';
        return `<tr>
          <td>${icon}</td>
          <td>${c.checkId}</td>
          <td>${c.state}</td>
          <td>${escapeHtml(c.expected)}</td>
          <td>${escapeHtml(c.actual)}</td>
          <td>${escapeHtml(c.message)}</td>
        </tr>`;
      }).join('\n');

      const screenshotImages = Object.entries(attempt.screenshots).map(([state, filePath]) => {
        try {
          const imageData = readFileSync(filePath);
          const base64 = imageData.toString('base64');
          return `<div class="screenshot">
            <img src="data:image/png;base64,${base64}" alt="${state}" />
            <span>${state}</span>
          </div>`;
        } catch {
          return `<div class="screenshot"><span>${state} (file not found)</span></div>`;
        }
      }).join('\n');

      const consoleErrorsHtml = attempt.consoleErrors.length > 0
        ? `<div class="console-errors">
            <h4>Console Errors (${attempt.consoleErrors.length})</h4>
            <pre>${attempt.consoleErrors.map(escapeHtml).join('\n')}</pre>
           </div>`
        : '';

      return `<div class="attempt">
        <h3>Attempt ${i + 1} (temp=${attempt.temperature}, score=${(attempt.score * 100).toFixed(1)}%, ${attempt.durationMs}ms)</h3>
        <div class="screenshot-grid">${screenshotImages}</div>
        <table class="checks-table">
          <thead><tr><th></th><th>Check</th><th>State</th><th>Expected</th><th>Actual</th><th>Message</th></tr></thead>
          <tbody>${checkRows}</tbody>
        </table>
        ${consoleErrorsHtml}
      </div>`;
    }).join('\n');

    return `<section class="spec-section">
      <h2>${statusIcon} ${escapeHtml(sr.specId)} <span class="difficulty">difficulty: ${sr.difficulty}</span></h2>
      <div class="spec-stats">
        <span class="stat">Best: ${bestPercent}%</span>
        <span class="stat">Avg: ${avgPercent}%</span>
        <span class="stat">pass@k: ${sr.passAtK ? 'Yes' : 'No'}</span>
      </div>
      ${attemptRows}
    </section>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Motion Spec Eval Report</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #1a1a1a; color: #f0f0f0; padding: 2rem; }
    h1 { font-size: 1.8rem; margin-bottom: 0.5rem; }
    .meta { color: #888; margin-bottom: 2rem; font-size: 0.9rem; }
    .overall-score { font-size: 3rem; font-weight: bold; margin: 1rem 0; }
    .overall-score.high { color: #4caf50; }
    .overall-score.medium { color: #ff9800; }
    .overall-score.low { color: #f44336; }
    .overall-stats { display: flex; gap: 2rem; margin-bottom: 2rem; }
    .stat { background: #2a2a2a; padding: 0.5rem 1rem; border-radius: 6px; font-size: 0.9rem; }
    .spec-section { background: #222; border-radius: 8px; padding: 1.5rem; margin-bottom: 2rem; border: 1px solid #333; }
    .spec-section h2 { font-size: 1.3rem; margin-bottom: 0.5rem; }
    .difficulty { font-size: 0.8rem; color: #888; font-weight: normal; }
    .spec-stats { display: flex; gap: 1rem; margin-bottom: 1rem; }
    .attempt { margin: 1rem 0; padding: 1rem; background: #2a2a2a; border-radius: 6px; }
    .attempt h3 { font-size: 1rem; margin-bottom: 0.5rem; color: #ccc; }
    .screenshot-grid { display: flex; gap: 1rem; overflow-x: auto; margin-bottom: 1rem; padding: 0.5rem 0; }
    .screenshot { text-align: center; flex-shrink: 0; }
    .screenshot img { max-width: 300px; border-radius: 4px; border: 1px solid #444; }
    .screenshot span { display: block; font-size: 0.8rem; color: #888; margin-top: 0.25rem; }
    .checks-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .checks-table th, .checks-table td { padding: 0.4rem 0.6rem; text-align: left; border-bottom: 1px solid #333; }
    .checks-table th { color: #888; font-weight: 600; }
    .console-errors { margin-top: 0.5rem; }
    .console-errors h4 { color: #f44336; font-size: 0.9rem; }
    .console-errors pre { background: #1a1a1a; padding: 0.5rem; border-radius: 4px; font-size: 0.8rem; overflow-x: auto; color: #ff8a80; }
  </style>
</head>
<body>
  <h1>Motion Spec Eval Report</h1>
  <div class="meta">
    <div>Model: ${escapeHtml(report.config.model)} | k=${report.config.k} | ${report.timestamp}</div>
  </div>
  <div class="overall-score ${parseFloat(scorePercent) >= 80 ? 'high' : parseFloat(scorePercent) >= 50 ? 'medium' : 'low'}">
    ${scorePercent}%
  </div>
  <div class="overall-stats">
    <span class="stat">Overall Score: ${scorePercent}%</span>
    <span class="stat">pass@k: ${passAtKPercent}%</span>
    <span class="stat">Specs: ${report.specResults.length}</span>
  </div>
  ${specSections}
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
