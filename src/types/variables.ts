/**
 * Types for variables and data-driven tests.
 * Used for extraction from page, CSV/JSON data sources, and variable interpolation.
 */

/** Declared variable (name only; value set at runtime or from data row) */
export interface VariableDecl {
  /** Unique variable name (e.g. username, orderId). Must be valid identifier. */
  name: string;
  /** Optional description for UI/export */
  description?: string;
}

/** Data source for data-driven runs: CSV or JSON content */
export type DataSourceType = 'csv' | 'json';

export interface DataSource {
  type: DataSourceType;
  /** Raw content (CSV string or JSON string) */
  content: string;
}

/** Variable values at runtime (string, number, or boolean) */
export type VariableValue = string | number | boolean;

export type VariableValues = Record<string, VariableValue>;

/**
 * Parse CSV content into array of objects.
 * First row is treated as header (variable names).
 * Returns [] on empty or invalid input.
 */
export function parseCsvToRows(content: string): Record<string, string>[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  const lines = trimmed.split(/\r?\n/).map((line) => line.trim());
  if (lines.length === 0) return [];

  const header = parseCsvLine(lines[0]);
  if (header.length === 0) return [];

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    header.forEach((key, idx) => {
      row[key] = values[idx] ?? '';
    });
    rows.push(row);
  }
  return rows;
}

/**
 * Parse a single CSV line respecting quoted fields.
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (inQuotes) {
      if (c === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        current += c;
      }
    } else if (c === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += c;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parse JSON content into array of objects.
 * Expects JSON array of objects or single object (wrapped in array).
 * Returns [] on invalid input.
 */
export function parseJsonToRows(content: string): Record<string, VariableValue>[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is Record<string, VariableValue> => item != null && typeof item === 'object');
    }
    if (parsed != null && typeof parsed === 'object') {
      return [parsed as Record<string, VariableValue>];
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Parse data source content into rows of variable values.
 */
export function parseDataSource(source: DataSource): Record<string, VariableValue>[] {
  if (source.type === 'csv') {
    return parseCsvToRows(source.content);
  }
  return parseJsonToRows(source.content);
}
