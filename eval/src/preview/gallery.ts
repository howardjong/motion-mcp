export function generateGalleryHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Motion Spec Eval - Interactive Preview</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #1a1a1a; color: #f0f0f0; display: flex; height: 100vh; overflow: hidden; }

    /* Sidebar */
    .sidebar { width: 280px; background: #222; border-right: 1px solid #333; overflow-y: auto; flex-shrink: 0; }
    .sidebar h1 { font-size: 1rem; padding: 1rem; border-bottom: 1px solid #333; color: #ccc; }
    .spec-list { list-style: none; }
    .spec-item { padding: 0.7rem 1rem; cursor: pointer; border-bottom: 1px solid #2a2a2a; display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; transition: background 0.15s; }
    .spec-item:hover { background: #2a2a2a; }
    .spec-item.active { background: #333; }
    .spec-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .spec-dot.pass { background: #4caf50; }
    .spec-dot.partial { background: #ff9800; }
    .spec-dot.fail { background: #f44336; }
    .spec-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .spec-score { color: #888; font-size: 0.75rem; }

    /* Main */
    .main { flex: 1; display: flex; flex-direction: column; overflow: hidden; }

    /* Attempt tabs */
    .attempt-tabs { display: flex; gap: 0; background: #222; border-bottom: 1px solid #333; flex-shrink: 0; }
    .attempt-tab { padding: 0.6rem 1rem; cursor: pointer; font-size: 0.8rem; color: #888; border-bottom: 2px solid transparent; transition: all 0.15s; }
    .attempt-tab:hover { color: #ccc; background: #2a2a2a; }
    .attempt-tab.active { color: #f0f0f0; border-bottom-color: #4caf50; }

    /* Preview area */
    .preview-area { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
    .iframe-container { flex: 1; position: relative; background: #111; overflow: hidden; min-height: 0; }
    .iframe-container iframe { border: none; width: 100%; height: 100%; }
    .interaction-hint { position: absolute; top: 1rem; right: 1rem; background: rgba(0,0,0,0.75); color: #aaa; padding: 0.5rem 0.8rem; border-radius: 6px; font-size: 0.8rem; opacity: 1; transition: opacity 1s; pointer-events: none; z-index: 10; }
    .interaction-hint.hidden { opacity: 0; }
    .open-full { position: absolute; bottom: 0.75rem; right: 0.75rem; background: #333; color: #ccc; border: 1px solid #444; padding: 0.35rem 0.7rem; border-radius: 4px; font-size: 0.75rem; cursor: pointer; z-index: 10; text-decoration: none; }
    .open-full:hover { background: #444; color: #fff; }

    /* Checks panel */
    .checks-panel { max-height: 250px; overflow-y: auto; background: #222; border-top: 1px solid #333; flex-shrink: 0; }
    .checks-panel table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
    .checks-panel th { text-align: left; padding: 0.4rem 0.6rem; color: #888; font-weight: 600; border-bottom: 1px solid #333; position: sticky; top: 0; background: #222; }
    .checks-panel td { padding: 0.35rem 0.6rem; border-bottom: 1px solid #2a2a2a; }
    .checks-panel tr.pass-row { background: rgba(76, 175, 80, 0.08); }
    .checks-panel tr.fail-row { background: rgba(244, 67, 54, 0.08); }
    .console-errors-toggle { padding: 0.4rem 0.6rem; font-size: 0.8rem; color: #f44336; cursor: pointer; border-top: 1px solid #333; }
    .console-errors-content { display: none; padding: 0.5rem; background: #1a1a1a; font-size: 0.75rem; color: #ff8a80; white-space: pre-wrap; word-break: break-all; max-height: 150px; overflow-y: auto; }
    .console-errors-content.open { display: block; }

    .empty-state { display: flex; align-items: center; justify-content: center; height: 100%; color: #555; font-size: 1rem; }
  </style>
</head>
<body>
  <div class="sidebar">
    <h1>Motion Spec Eval</h1>
    <ul class="spec-list" id="specList"></ul>
  </div>
  <div class="main">
    <div class="attempt-tabs" id="attemptTabs"></div>
    <div class="preview-area">
      <div class="iframe-container" id="iframeContainer">
        <div class="empty-state" id="emptyState">Select a spec from the sidebar</div>
      </div>
      <div class="checks-panel" id="checksPanel"></div>
    </div>
  </div>

  <script>
    let report = null;
    let activeSpecId = null;
    let activeAttemptIdx = 0;

    async function init() {
      const res = await fetch('/api/results');
      report = await res.json();
      buildSidebar();
      if (report.specResults.length > 0) {
        selectSpec(report.specResults[0].specId);
      }
    }

    function buildSidebar() {
      const list = document.getElementById('specList');
      list.innerHTML = report.specResults.map(sr => {
        const dotClass = sr.allChecksPassed ? 'pass' : sr.bestScore > 0 ? 'partial' : 'fail';
        const pct = (sr.bestScore * 100).toFixed(0);
        return '<li class="spec-item" data-spec="' + escapeAttr(sr.specId) + '">' +
          '<span class="spec-dot ' + dotClass + '"></span>' +
          '<span class="spec-name">' + escapeHtml(sr.specId) + '</span>' +
          '<span class="spec-score">' + pct + '%</span>' +
          '</li>';
      }).join('');

      list.addEventListener('click', e => {
        const item = e.target.closest('.spec-item');
        if (item) selectSpec(item.dataset.spec);
      });
    }

    function selectSpec(specId) {
      activeSpecId = specId;
      activeAttemptIdx = 0;

      document.querySelectorAll('.spec-item').forEach(el => {
        el.classList.toggle('active', el.dataset.spec === specId);
      });

      const sr = report.specResults.find(s => s.specId === specId);
      if (!sr) return;

      // Build attempt tabs
      const tabs = document.getElementById('attemptTabs');
      tabs.innerHTML = sr.attempts.map((a, i) =>
        '<div class="attempt-tab' + (i === 0 ? ' active' : '') + '" data-idx="' + i + '">' +
        'Attempt ' + i + ' (temp=' + a.temperature + ')' +
        '</div>'
      ).join('');

      tabs.addEventListener('click', e => {
        const tab = e.target.closest('.attempt-tab');
        if (tab) selectAttempt(parseInt(tab.dataset.idx));
      });

      loadAttempt(sr, 0);
    }

    function selectAttempt(idx) {
      activeAttemptIdx = idx;
      document.querySelectorAll('.attempt-tab').forEach((el, i) => {
        el.classList.toggle('active', i === idx);
      });
      const sr = report.specResults.find(s => s.specId === activeSpecId);
      if (sr) loadAttempt(sr, idx);
    }

    function loadAttempt(sr, idx) {
      const attempt = sr.attempts[idx];
      if (!attempt) return;

      const container = document.getElementById('iframeContainer');
      const emptyState = document.getElementById('emptyState');
      if (emptyState) emptyState.remove();

      // Remove old iframe/hint/link
      container.querySelectorAll('iframe, .interaction-hint, .open-full').forEach(el => el.remove());

      // Derive generation path
      const htmlPath = attempt.generatedHtml.replace(/^output\\//, '');
      const src = '/generations/' + htmlPath.replace(/^generations\\//, '');

      // Create iframe
      const iframe = document.createElement('iframe');
      iframe.src = src;
      container.appendChild(iframe);

      // Open full size link
      const link = document.createElement('a');
      link.className = 'open-full';
      link.href = src;
      link.target = '_blank';
      link.textContent = 'Open Full Size';
      container.appendChild(link);

      // Interaction hint
      const hint = document.createElement('div');
      hint.className = 'interaction-hint';
      hint.textContent = getInteractionHint(sr.specId);
      container.appendChild(hint);
      setTimeout(() => hint.classList.add('hidden'), 3000);

      // Checks panel
      renderChecks(attempt);
    }

    function getInteractionHint(specId) {
      const id = specId.toLowerCase();
      if (id.includes('hover') || id.includes('grouphover')) return 'Try hovering over the element';
      if (id.includes('active') || id.includes('press') || id.includes('snap')) return 'Try clicking and holding';
      if (id.includes('pointer') || id.includes('parallax') || id.includes('tilt')) return 'Try moving your pointer over the element';
      if (id.includes('focus')) return 'Try tabbing to focus the element';
      if (id.includes('reveal') || id.includes('spotlight')) return 'Try moving your pointer over the element';
      return 'Try interacting with the element';
    }

    function renderChecks(attempt) {
      const panel = document.getElementById('checksPanel');
      const rows = attempt.checks.map(c => {
        const icon = c.passed ? '&#x2705;' : '&#x274C;';
        const cls = c.passed ? 'pass-row' : 'fail-row';
        return '<tr class="' + cls + '">' +
          '<td>' + icon + '</td>' +
          '<td>' + escapeHtml(c.checkId) + '</td>' +
          '<td>' + escapeHtml(c.state) + '</td>' +
          '<td>' + escapeHtml(c.expected) + '</td>' +
          '<td>' + escapeHtml(c.actual) + '</td>' +
          '</tr>';
      }).join('');

      let html = '<table><thead><tr><th></th><th>Check</th><th>State</th><th>Expected</th><th>Actual</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table>';

      if (attempt.consoleErrors.length > 0) {
        html += '<div class="console-errors-toggle" onclick="this.nextElementSibling.classList.toggle(&quot;open&quot;)">' +
          'Console Errors (' + attempt.consoleErrors.length + ') &#x25B6;</div>' +
          '<div class="console-errors-content">' + escapeHtml(attempt.consoleErrors.join('\\n')) + '</div>';
      }

      panel.innerHTML = html;
    }

    function escapeHtml(str) {
      const d = document.createElement('div');
      d.textContent = str;
      return d.innerHTML;
    }

    function escapeAttr(str) {
      return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    }

    init();
  </script>
</body>
</html>`;
}
