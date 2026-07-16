/**
 * Mini floating toolbar shown on the page when recording.
 * Light theme, icon-only for a compact single row. Pause/Resume, Stop, Wait (1s/2s/5s), Assert URL.
 */

export interface ToolbarProOptions {
  onWait?: (seconds: number) => void;
  onAssertUrl?: () => void;
}

let toolbarEl: HTMLDivElement | null = null;
let dragOffset = { x: 0, y: 0 };

function createToolbar(
  onPauseResume: () => void,
  onStop: () => void,
  isPaused: () => boolean,
  proOptions?: ToolbarProOptions
): HTMLDivElement {
  const bar = document.createElement('div');
  bar.id = 'flowmint-floating-toolbar';
  bar.setAttribute('data-flowmint-recorder', 'true');
  bar.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 2147483647;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 6px 8px;
    background: #ffffff;
    border-radius: 10px;
    box-shadow: 0 4px 24px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.08);
    font-family: system-ui, -apple-system, sans-serif;
    user-select: none;
    color: #1e293b;
  `;

  const style = document.createElement('style');
  style.textContent = `
    [data-flowmint-recorder].flowmint-toolbar-dragging { opacity: 0.98; }
    #flowmint-floating-toolbar button {
      border: 1px solid rgba(0,0,0,0.12);
      cursor: pointer;
      padding: 5px;
      border-radius: 6px;
      transition: transform 0.1s, background 0.15s, box-shadow 0.15s;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: inherit;
    }
    #flowmint-floating-toolbar button svg { width: 18px; height: 18px; }
    #flowmint-floating-toolbar button:hover { transform: scale(1.06); box-shadow: 0 1px 4px rgba(0,0,0,0.12); }
    #flowmint-floating-toolbar button:active { transform: scale(0.96); }
    #flowmint-floating-toolbar .flowmint-status {
      color: #475569;
      font-size: 11px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 5px;
      padding-right: 6px;
      border-right: 1px solid #e2e8f0;
      margin-right: 4px;
    }
    #flowmint-floating-toolbar .flowmint-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #ef4444;
      animation: flowmint-pulse 1.5s ease-in-out infinite;
    }
    #flowmint-floating-toolbar .flowmint-dot.paused {
      background: #eab308;
      animation: none;
    }
    @keyframes flowmint-pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.8; transform: scale(1.1); }
    }
  `;
  document.head.appendChild(style);

  const iconPause = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
  const iconPlay = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  const iconStop = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12"/></svg>';
  const iconWait = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7V7z"/></svg>';
  const iconUrl = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>';

  const statusEl = document.createElement('div');
  statusEl.className = 'flowmint-status';
  const dotSpan = document.createElement('span');
  dotSpan.className = 'flowmint-dot';
  dotSpan.id = 'flowmint-toolbar-dot';
  const textSpan = document.createElement('span');
  textSpan.id = 'flowmint-toolbar-text';
  textSpan.textContent = 'Rec';
  statusEl.appendChild(dotSpan);
  statusEl.appendChild(textSpan);

  const pauseBtn = document.createElement('button');
  pauseBtn.title = 'Pause';
  pauseBtn.innerHTML = iconPause;
  pauseBtn.style.background = '#fef3c7';
  pauseBtn.style.color = '#b45309';
  pauseBtn.style.borderColor = '#fcd34d';
  pauseBtn.setAttribute('aria-label', 'Pause');
  pauseBtn.addEventListener('click', () => onPauseResume());

  const stopBtn = document.createElement('button');
  stopBtn.title = 'Stop';
  stopBtn.innerHTML = iconStop;
  stopBtn.style.background = '#fee2e2';
  stopBtn.style.color = '#b91c1c';
  stopBtn.style.borderColor = '#fecaca';
  stopBtn.setAttribute('aria-label', 'Stop');
  stopBtn.addEventListener('click', () => onStop());

  function updatePauseButton(): void {
    pauseBtn.title = isPaused() ? 'Resume' : 'Pause';
    pauseBtn.innerHTML = isPaused() ? iconPlay : iconPause;
    pauseBtn.setAttribute('aria-label', isPaused() ? 'Resume' : 'Pause');
    pauseBtn.style.background = isPaused() ? '#dcfce7' : '#fef3c7';
    pauseBtn.style.color = isPaused() ? '#166534' : '#b45309';
    pauseBtn.style.borderColor = isPaused() ? '#86efac' : '#fcd34d';
    const dot = bar.querySelector('#flowmint-toolbar-dot');
    const text = bar.querySelector('#flowmint-toolbar-text');
    if (dot) dot.classList.toggle('paused', isPaused());
    if (text) text.textContent = isPaused() ? 'Paused' : 'Rec';
  }

  bar.appendChild(statusEl);
  bar.appendChild(pauseBtn);
  bar.appendChild(stopBtn);

  if (proOptions?.onWait) {
    ([1, 2, 5] as const).forEach((s) => {
      const btn = document.createElement('button');
      btn.title = `Wait ${s}s`;
      btn.innerHTML = iconWait;
      btn.style.background = '#dbeafe';
      btn.style.color = '#1d4ed8';
      btn.style.borderColor = '#93c5fd';
      btn.setAttribute('aria-label', `Wait ${s}s`);
      btn.addEventListener('click', () => proOptions.onWait?.(s));
      const badge = document.createElement('span');
      badge.textContent = String(s);
      badge.style.cssText = 'position:absolute;top:1px;right:2px;font-size:8px;font-weight:700;line-height:1;';
      btn.style.position = 'relative';
      btn.appendChild(badge);
      bar.appendChild(btn);
    });
  }
  if (proOptions?.onAssertUrl) {
    const assertBtn = document.createElement('button');
    assertBtn.title = 'Assert URL';
    assertBtn.innerHTML = iconUrl;
    assertBtn.style.background = '#f3e8ff';
    assertBtn.style.color = '#6b21a8';
    assertBtn.style.borderColor = '#c4b5fd';
    assertBtn.setAttribute('aria-label', 'Assert URL');
    assertBtn.addEventListener('click', () => proOptions.onAssertUrl?.());
    bar.appendChild(assertBtn);
  }

  // Draggable
  bar.addEventListener('mousedown', (e: MouseEvent) => {
    if ((e.target as HTMLElement).tagName === 'BUTTON') return;
    bar.classList.add('flowmint-toolbar-dragging');
    dragOffset = { x: e.clientX - bar.getBoundingClientRect().left, y: e.clientY - bar.getBoundingClientRect().top };
    function move(ev: MouseEvent) {
      const x = ev.clientX - dragOffset.x;
      const y = ev.clientY - dragOffset.y;
      bar.style.left = `${Math.max(0, x)}px`;
      bar.style.top = `${Math.max(0, y)}px`;
      bar.style.right = 'auto';
      bar.style.bottom = 'auto';
    }
    function up() {
      bar.classList.remove('flowmint-toolbar-dragging');
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
    }
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  });

  (bar as unknown as { updatePause: () => void }).updatePause = updatePauseButton;
  return bar;
}

export function showFloatingToolbar(
  onPauseResume: () => void,
  onStop: () => void,
  isPaused: () => boolean,
  proOptions?: ToolbarProOptions
): void {
  if (toolbarEl) return;
  toolbarEl = createToolbar(onPauseResume, onStop, isPaused, proOptions);
  document.body.appendChild(toolbarEl);
}

export function hideFloatingToolbar(): void {
  if (toolbarEl) {
    toolbarEl.remove();
    toolbarEl = null;
  }
}

export function updateFloatingToolbarPauseState(): void {
  if (toolbarEl && (toolbarEl as unknown as { updatePause: () => void }).updatePause) {
    (toolbarEl as unknown as { updatePause: () => void }).updatePause();
  }
}
