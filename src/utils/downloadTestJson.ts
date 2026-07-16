/**
 * Download a test (steps + metadata) as a JSON file.
 * Mirror of import: same shape so the file can be re-imported.
 */

import type { Test } from '@/types/actions';

export function downloadTestAsJson(test: Test, filename?: string): void {
  const json = JSON.stringify(test, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename ?? `${(test.name || 'test').replace(/[^a-zA-Z0-9_-]+/g, '_')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
