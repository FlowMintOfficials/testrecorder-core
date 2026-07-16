/**
 * Variables & Data-driven panel: declare variables, set CSV/JSON data source, run with data.
 * Production-ready UI for variables and data-driven test runs.
 */

import { useState, useRef, useEffect } from 'react';
import { Database, FileText, Play, Plus, Trash2, Loader2, Upload } from 'lucide-react';
import { useRecordingStore, type RecordingStore } from '../store/recordingStore';
import type { DataSourceType } from '@/types/variables';
import type { ExtractAction } from '@/types/actions';
import { isValidVariableName } from '@/utils/interpolation';

const DATA_SOURCE_PLACEHOLDER_CSV = `username,password
user1,pass1
user2,pass2`;

const DATA_SOURCE_PLACEHOLDER_JSON = `[
  { "username": "user1", "password": "pass1" },
  { "username": "user2", "password": "pass2" }
]`;

export function VariablesAndDataPanel() {
  const actions = useRecordingStore((s: RecordingStore) => s.actions);
  const currentTest = useRecordingStore((s: RecordingStore) => s.currentTest);
  const updateTestVariables = useRecordingStore((s: RecordingStore) => s.updateTestVariables);
  const updateTestDataSource = useRecordingStore((s: RecordingStore) => s.updateTestDataSource);
  const runPlaybackWithData = useRecordingStore((s: RecordingStore) => s.runPlaybackWithData);
  const isPlaying = useRecordingStore((s: RecordingStore) => s.isPlaying);
  const dataRunIteration = useRecordingStore((s: RecordingStore) => s.dataRunIteration);
  const dataRunTotal = useRecordingStore((s: RecordingStore) => s.dataRunTotal);
  const [newVarName, setNewVarName] = useState('');
  const [dataSourceType, setDataSourceType] = useState<DataSourceType>('csv');
  const [dataSourceContent, setDataSourceContent] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const variables = currentTest?.variables ?? [];
  const dataSource = currentTest?.dataSource;

  // Keep textarea in sync with store when dataSource is set (e.g. after load or import)
  useEffect(() => {
    if (dataSource?.content != null) {
      setDataSourceContent(dataSource.content);
      setDataSourceType(dataSource.type);
    }
  }, [dataSource?.content, dataSource?.type]);

  const extractVarNames = actions
    .filter((a): a is ExtractAction => a.type === 'extract')
    .map((a) => a.variableName);
  const allVarNames = Array.from(
    new Set([...variables.map((v: { name: string }) => v.name), ...extractVarNames])
  );

  const handleAddVariable = () => {
    const name = newVarName.trim();
    if (!name) return;
    if (!isValidVariableName(name)) return;
    if (variables.some((v: { name: string }) => v.name === name)) return;
    updateTestVariables([...variables, { name }]);
    setNewVarName('');
  };

  const handleRemoveVariable = (name: string) => {
    updateTestVariables(variables.filter((v: { name: string }) => v.name !== name));
  };

  const handleSaveDataSource = () => {
    const content = dataSourceContent.trim();
    if (!content) {
      updateTestDataSource(null);
      return;
    }
    updateTestDataSource({ type: dataSourceType, content });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '').trim();
      if (!content) return;
      const name = file.name.toLowerCase();
      const type: DataSourceType = name.endsWith('.json') ? 'json' : 'csv';
      setDataSourceType(type);
      setDataSourceContent(content);
      updateTestDataSource({ type, content });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRunWithData = async () => {
    const content = dataSourceContent.trim();
    if (!content) {
      alert('Add CSV or JSON data first, then click "Run with data".');
      return;
    }
    updateTestDataSource({ type: dataSourceType, content });
    const result = await runPlaybackWithData();
    if (!result.success && result.error) alert(result.error);
  };

  const hasData = dataSourceContent.trim().length > 0;

  return (
    <section className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 rounded-2xl overflow-hidden shadow-soft">
      <div className="p-4 border-b border-slate-200 dark:border-slate-600 bg-gradient-to-r from-slate-50 to-primary-50/30 dark:from-slate-700/50 dark:to-slate-700/30">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Database className="w-5 h-5 text-primary-600 dark:text-primary-400" />
          Data-driven tests
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Declare variable names, add CSV or JSON data, and run the test once per row.
        </p>
      </div>
      <div className="p-4 space-y-4">
        {/* Declared variable names */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Variable names</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {allVarNames.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-50 dark:bg-primary-900/50 text-primary-800 dark:text-primary-200 text-sm font-medium"
              >
                {name}
                {variables.some((v: { name: string }) => v.name === name) && (
                  <button
                    type="button"
                    onClick={() => handleRemoveVariable(name)}
                    className="p-0.5 rounded hover:bg-primary-200 dark:hover:bg-primary-700"
                    aria-label={`Remove ${name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newVarName}
              onChange={(e) => setNewVarName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddVariable()}
              placeholder="Add variable (e.g. username)"
              className="flex-1 min-w-0 px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl text-sm focus:outline-none focus:border-primary-500"
            />
            <button
              type="button"
              onClick={handleAddVariable}
              className="flex items-center gap-1 px-3 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>

        {/* Data source */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Data source (CSV or JSON)
          </label>
          <div className="flex flex-wrap gap-2 mb-2">
            <button
              type="button"
              onClick={() => setDataSourceType('csv')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                (dataSource?.type ?? dataSourceType) === 'csv'
                  ? 'bg-primary-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-500'
              }`}
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => setDataSourceType('json')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                (dataSource?.type ?? dataSourceType) === 'json'
                  ? 'bg-primary-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-500'
              }`}
            >
              JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="hidden"
              onChange={handleImportFile}
              aria-label="Import CSV or JSON file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-100 dark:bg-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-500"
            >
              <Upload className="w-4 h-4" />
              Import file
            </button>
          </div>
          <textarea
            value={dataSourceContent}
            onChange={(e) => setDataSourceContent(e.target.value)}
            onBlur={handleSaveDataSource}
            placeholder={
              (dataSource?.type ?? dataSourceType) === 'csv'
                ? DATA_SOURCE_PLACEHOLDER_CSV
                : DATA_SOURCE_PLACEHOLDER_JSON
            }
            rows={5}
            className="w-full px-3 py-2 border-2 border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl text-sm font-mono focus:outline-none focus:border-primary-500 resize-y min-h-[100px]"
          />
          <button
            type="button"
            onClick={handleSaveDataSource}
            className="mt-2 text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium"
          >
            Save data source
          </button>
        </div>

        {/* Run with data */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-600">
          <button
            type="button"
            onClick={handleRunWithData}
            disabled={isPlaying || !hasData}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-primary-500 to-accent-500 hover:from-primary-600 hover:to-accent-600 disabled:opacity-50 text-white rounded-xl font-medium"
          >
            {isPlaying && dataRunTotal > 0 ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Running iteration {dataRunIteration} / {dataRunTotal}
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                Run with data
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
