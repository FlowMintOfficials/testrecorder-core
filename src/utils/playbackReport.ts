/**
 * Generate a self-contained HTML report for playback results with step screenshots.
 */

import type { Action } from '@/types/actions';
import type { PlaybackStepResult } from '@/sidepanel/store/recordingStore';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generatePlaybackReportHtml(
  testName: string,
  actions: Action[],
  results: PlaybackStepResult[]
): string {
  const date = new Date().toISOString();
  const resultByActionId = new Map(results.map((r) => [r.actionId, r]));
  const passed = results.filter((r) => r.success).length;
  const failed = results.filter((r) => !r.success).length;
  const total = results.length;

  const stepsHtml = actions
    .map((action, i) => {
      const result = resultByActionId.get(action.id);
      const skipped = result === undefined;
      const statusClass = skipped ? 'skip' : result.success ? 'pass' : 'fail';
      const statusText = skipped ? 'Skipped' : result.success ? 'Pass' : 'Fail';
      const desc = action.description || action.type;
      const errorBlock = result?.error
        ? `<div class="step-error">${escapeHtml(result.error)}</div>`
        : '';
      const imgBlock =
        result?.screenshot ?
          `<div class="step-screenshot"><img src="${escapeHtml(result.screenshot)}" alt="Step ${i + 1}" /></div>`
        : '<div class="step-screenshot no-image">' + (skipped ? 'Skipped' : 'No screenshot') + '</div>';

      return `
      <div class="step ${statusClass}">
        <div class="step-header">
          <span class="step-num">${i + 1}</span>
          <span class="step-type">${escapeHtml(String(action.type))}</span>
          <span class="step-status ${statusClass}">${statusText}</span>
        </div>
        <div class="step-desc">${escapeHtml(desc)}</div>
        ${errorBlock}
        ${imgBlock}
      </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>FlowMint Report: ${escapeHtml(testName)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    :root {
      --bg: #f1f5f9;
      --surface: #ffffff;
      --text: #0f172a;
      --text-muted: #64748b;
      --accent: #0d9488;
      --accent-light: #ccfbf1;
      --pass: #059669;
      --pass-bg: #d1fae5;
      --fail: #dc2626;
      --fail-bg: #fee2e2;
      --skip: #64748b;
      --skip-bg: #f1f5f9;
      --border: #e2e8f0;
      --radius: 16px;
      --radius-sm: 10px;
      --shadow: 0 1px 3px rgba(0,0,0,.06);
      --shadow-lg: 0 10px 40px -10px rgba(0,0,0,.12);
    }
    body {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      margin: 0;
      padding: 32px 24px 48px;
      background: var(--bg);
      color: var(--text);
      font-size: 15px;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    .report {
      max-width: 880px;
      margin: 0 auto;
      background: var(--surface);
      border-radius: var(--radius);
      box-shadow: var(--shadow-lg);
      overflow: hidden;
    }
    .report-header {
      padding: 32px 32px 28px;
      background: linear-gradient(145deg, #0f766e 0%, #0d9488 50%, #14b8a6 100%);
      color: #fff;
      position: relative;
      overflow: hidden;
    }
    .report-header::before {
      content: '';
      position: absolute;
      top: 0; right: 0; bottom: 0; left: 0;
      background: radial-gradient(ellipse 80% 60% at 100% 0%, rgba(255,255,255,.12) 0%, transparent 60%);
      pointer-events: none;
    }
    .report-header h1 {
      margin: 0 0 6px;
      font-size: 1.5rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      position: relative;
    }
    .report-meta {
      font-size: 0.8125rem;
      opacity: .92;
      font-weight: 500;
      position: relative;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      padding: 24px 32px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
    }
    .summary-card {
      text-align: center;
      padding: 16px;
      border-radius: var(--radius-sm);
      background: var(--bg);
      border: 1px solid var(--border);
    }
    .summary-card .value {
      display: block;
      font-size: 1.75rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      margin-bottom: 2px;
    }
    .summary-card .label {
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--text-muted);
    }
    .summary-card.total .value { color: var(--text); }
    .summary-card.passed .value { color: var(--pass); }
    .summary-card.passed { background: var(--pass-bg); border-color: rgba(5,150,105,.2); }
    .summary-card.failed .value { color: var(--fail); }
    .summary-card.failed { background: var(--fail-bg); border-color: rgba(220,38,38,.2); }
    .steps { padding: 28px 32px 32px; }
    .steps-title {
      font-size: 0.8125rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
      margin-bottom: 20px;
    }
    .step {
      border-radius: var(--radius-sm);
      margin-bottom: 20px;
      overflow: hidden;
      border: 1px solid var(--border);
      background: var(--surface);
      transition: box-shadow .2s ease;
    }
    .step:hover { box-shadow: var(--shadow); }
    .step.pass { border-left: 4px solid var(--pass); }
    .step.fail { border-left: 4px solid var(--fail); }
    .step.skip { border-left: 4px solid var(--skip); }
    .step-header {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 14px 18px;
      background: var(--bg);
      font-size: 0.875rem;
    }
    .step-num {
      width: 28px;
      height: 28px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 0.8125rem;
      color: var(--text-muted);
      background: var(--surface);
      border-radius: 8px;
      border: 1px solid var(--border);
      flex-shrink: 0;
    }
    .step-type {
      color: var(--text);
      font-weight: 600;
      text-transform: capitalize;
    }
    .step-status {
      margin-left: auto;
      font-weight: 600;
      padding: 4px 12px;
      border-radius: 8px;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .step-status.pass { background: var(--pass-bg); color: var(--pass); }
    .step-status.fail { background: var(--fail-bg); color: var(--fail); }
    .step-status.skip { background: var(--skip-bg); color: var(--skip); }
    .step-desc {
      padding: 12px 18px 14px;
      font-size: 0.9375rem;
      color: var(--text-muted);
      font-weight: 500;
    }
    .step-error {
      padding: 10px 18px 14px;
      font-size: 0.875rem;
      color: var(--fail);
      background: var(--fail-bg);
      border-top: 1px solid rgba(220,38,38,.1);
      font-weight: 500;
    }
    .step-screenshot {
      padding: 14px 18px 18px;
      border-top: 1px solid var(--border);
    }
    .step-screenshot img {
      max-width: 100%;
      height: auto;
      border-radius: 10px;
      border: 1px solid var(--border);
      display: block;
      box-shadow: var(--shadow);
    }
    .step-screenshot.no-image {
      color: var(--text-muted);
      font-size: 0.875rem;
      font-weight: 500;
    }
  </style>
</head>
<body>
  <div class="report">
    <div class="report-header">
      <h1>${escapeHtml(testName)}</h1>
      <div class="report-meta">${escapeHtml(date)} · FlowMint Playback Report</div>
    </div>
    <div class="summary">
      <div class="summary-card total">
        <span class="value">${total}</span>
        <span class="label">Total steps</span>
      </div>
      <div class="summary-card passed">
        <span class="value">${passed}</span>
        <span class="label">Passed</span>
      </div>
      <div class="summary-card failed">
        <span class="value">${failed}</span>
        <span class="label">Failed</span>
      </div>
    </div>
    <div class="steps">
      <div class="steps-title">Steps</div>
      ${stepsHtml}
    </div>
  </div>
</body>
</html>`;
}

export function downloadPlaybackReport(
  testName: string,
  actions: Action[],
  results: PlaybackStepResult[],
  filename?: string
): void {
  const html = generatePlaybackReportHtml(testName, actions, results);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const name = filename ?? `flowmint-report-${testName.replace(/[^a-z0-9-_]/gi, '-')}-${Date.now()}.html`;
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
