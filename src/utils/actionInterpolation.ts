/**
 * Interpolate variable placeholders in action fields for playback.
 * Used by the background service worker when running tests with variables.
 */

import type { Action, NavigateAction, TypeAction, SelectAction, AssertAction, ExtractAction } from '@/types/actions';
import type { VariableValues } from '@/types/variables';
import { interpolate } from './interpolation';

/**
 * Returns a deep clone of the action with all interpolatable string fields
 * replaced using the given variable values. Used during playback so that
 * {{variableName}} in url, value, selector, expected, etc. are resolved.
 */
export function interpolateAction(action: Action, vars: VariableValues): Action {
  const interp = (s: string) => interpolate(s, vars);

  switch (action.type) {
    case 'navigate': {
      const a = action as NavigateAction;
      return { ...a, url: interp(a.url), selector: interp(a.selector), description: interp(a.description) };
    }
    case 'type': {
      const a = action as TypeAction;
      return {
        ...a,
        value: interp(a.value),
        selector: interp(a.selector),
        description: interp(a.description),
        ...(a.idSelector && { idSelector: interp(a.idSelector) }),
        ...(a.xpath && { xpath: interp(a.xpath) })
      };
    }
    case 'select': {
      const a = action as SelectAction;
      return {
        ...a,
        value: interp(a.value),
        selector: interp(a.selector),
        description: interp(a.description),
        ...(a.idSelector && { idSelector: interp(a.idSelector) }),
        ...(a.xpath && { xpath: interp(a.xpath) })
      };
    }
    case 'assert': {
      const a = action as AssertAction;
      const expected = typeof a.expected === 'string' ? interp(a.expected) : a.expected;
      return {
        ...a,
        expected: expected as string | number | boolean,
        selector: interp(a.selector),
        description: interp(a.description),
        ...(a.attribute && { attribute: interp(a.attribute) }),
        ...(a.idSelector && { idSelector: interp(a.idSelector) }),
        ...(a.xpath && { xpath: interp(a.xpath) })
      };
    }
    case 'extract': {
      const a = action as ExtractAction;
      return {
        ...a,
        selector: interp(a.selector),
        description: interp(a.description),
        ...(a.attribute && { attribute: interp(a.attribute) }),
        ...(a.idSelector && { idSelector: interp(a.idSelector) }),
        ...(a.xpath && { xpath: interp(a.xpath) })
      };
    }
    default: {
      const a = { ...action };
      (a as { selector: string }).selector = interp(action.selector);
      (a as { description: string }).description = interp(action.description);
      if (action.idSelector) (a as { idSelector: string }).idSelector = interp(action.idSelector);
      if (action.xpath) (a as { xpath: string }).xpath = interp(action.xpath);
      return a as Action;
    }
  }
}
