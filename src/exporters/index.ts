/**
 * Exporter registry
 * Central place to access all language exporters
 */

import { JavaScriptExporter } from './javascript';
import { PythonExporter } from './python';
import { JavaExporter } from './java';
import { CSharpExporter } from './csharp';
import { RubyExporter } from './ruby';
import { CypressExporter } from './cypress';
import { WebdriverIOExporter } from './webdriverio';
import { RobotFrameworkExporter } from './robot';
import { PlaywrightPomExporter } from './playwrightPom';
import type { Exporter } from './base';

export {
  JavaScriptExporter,
  PythonExporter,
  JavaExporter,
  CSharpExporter,
  RubyExporter,
  CypressExporter,
  WebdriverIOExporter,
  RobotFrameworkExporter,
  PlaywrightPomExporter
};
export type { Exporter };

/** Single source of truth for the exporter registry (id -> factory). */
const EXPORTER_FACTORIES: Record<string, () => Exporter> = {
  javascript: () => new JavaScriptExporter(),
  'playwright-pom': () => new PlaywrightPomExporter(),
  python: () => new PythonExporter(),
  java: () => new JavaExporter(),
  csharp: () => new CSharpExporter(),
  ruby: () => new RubyExporter(),
  cypress: () => new CypressExporter(),
  webdriverio: () => new WebdriverIOExporter(),
  robot: () => new RobotFrameworkExporter()
};

/**
 * Get an exporter instance by language ID
 */
export function getExporter(languageId: string): Exporter {
  const factory = EXPORTER_FACTORIES[languageId];
  if (!factory) throw new Error(`Unknown language: ${languageId}`);
  return factory();
}

/**
 * Get list of all available exporters
 */
export function getAvailableExporters(): Array<{
  id: string;
  name: string;
  framework: string;
  extension: string;
}> {
  return Object.entries(EXPORTER_FACTORIES).map(([id, factory]) => {
    const exporter = factory();
    return {
      id,
      name: exporter.getLanguageName(),
      framework: exporter.getFrameworkName(),
      extension: exporter.getFileExtension()
    };
  });
}
