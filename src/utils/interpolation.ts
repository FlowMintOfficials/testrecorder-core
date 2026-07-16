/**
 * Variable interpolation for playback and export.
 * Replaces {{variableName}} in strings with current variable values.
 */

import type { VariableValues } from '@/types/variables';

const INTERPOLATION_REGEX = /\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g;

/**
 * Replace all {{variableName}} placeholders in a string with values from vars.
 * Missing variables are replaced with empty string.
 */
export function interpolate(
  str: string,
  vars: VariableValues
): string {
  if (typeof str !== 'string') return str;
  return str.replace(INTERPOLATION_REGEX, (_, name: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) {
      return String(vars[name]);
    }
    return '';
  });
}

/**
 * Check if a string contains any {{variableName}} placeholder.
 */
export function hasPlaceholders(str: string): boolean {
  if (typeof str !== 'string') return false;
  const re = /\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/;
  return re.test(str);
}

/**
 * Extract variable names referenced in a string.
 */
export function getReferencedVariables(str: string): string[] {
  if (typeof str !== 'string') return [];
  const names: string[] = [];
  let m: RegExpExecArray | null;
  INTERPOLATION_REGEX.lastIndex = 0;
  while ((m = INTERPOLATION_REGEX.exec(str)) !== null) {
    if (!names.includes(m[1])) names.push(m[1]);
  }
  return names;
}

/**
 * Validate variable name: alphanumeric and underscore only, must not start with number.
 */
export function isValidVariableName(name: string): boolean {
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name) && name.length > 0;
}
