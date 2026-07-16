/**
 * Sidebar navigation component - Modern left sidebar
 */

import { useState, useEffect } from 'react';
import { List, Code, Settings, Play, Circle, ExternalLink, FolderOpen, Database } from 'lucide-react';
import type { TabType } from '@/types/tabs';
import { loadExtensionConfig, getBrandingFromConfig } from '@/types/extensionConfig';

interface SidebarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  actionsCount: number;
  isRecording: boolean;
  isPaused: boolean;
}

export function Sidebar({ activeTab, onTabChange, actionsCount, isRecording, isPaused }: SidebarProps) {
  const [appName, setAppName] = useState('FlowMint');
  const [tagline, setTagline] = useState('Test Recorder');

  useEffect(() => {
    loadExtensionConfig().then((config) => {
      const branding = getBrandingFromConfig(config);
      if (branding?.appName) setAppName(branding.appName);
      if (branding?.tagline) setTagline(branding.tagline ?? 'Test Recorder');
    });
  }, []);

  const toggleWindowSize = async () => {
    try {
      const currentWindow = await chrome.windows.getCurrent();
      
      if (currentWindow.id && currentWindow.type === 'popup') {
        const isCompact = currentWindow.width && currentWindow.width < 700;
        
        if (isCompact) {
          // Expand to large mode
          await chrome.windows.update(currentWindow.id, {
            width: 1100,
            height: 850,
            left: Math.floor((window.screen.availWidth - 1100) / 2),
            top: Math.floor((window.screen.availHeight - 850) / 2)
          });
        } else {
          // Compact mode
          await chrome.windows.update(currentWindow.id, {
            width: 450,
            height: Math.min(window.screen.availHeight - 100, 850),
            left: 50,
            top: 50
          });
        }
      }
    } catch (error) {
      console.error('Failed to resize window:', error);
    }
  };

  const navItems = [
    { 
      id: 'actions' as TabType, 
      label: 'Steps', 
      icon: List, 
      badge: actionsCount > 0 ? actionsCount : undefined,
      description: 'Record and manage steps'
    },
    { 
      id: 'variables' as TabType, 
      label: 'Data-driven', 
      icon: Database,
      description: 'Run test with CSV/JSON'
    },
    { 
      id: 'export' as TabType, 
      label: 'Export', 
      icon: Code,
      description: 'Generate test code'
    },
    { 
      id: 'suites' as TabType, 
      label: 'Suites', 
      icon: FolderOpen,
      description: 'Saved tests'
    },
    { 
      id: 'settings' as TabType, 
      label: 'Settings', 
      icon: Settings,
      description: 'Configure preferences'
    }
  ];

  return (
    <aside className="w-64 flex-shrink-0 bg-gradient-to-b from-slate-900 to-slate-800 text-white flex flex-col shadow-large">
      {/* Logo and branding */}
      <div className="p-6 border-b border-slate-700/50">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl flex items-center justify-center shadow-medium">
            <Play className="w-5 h-5 text-white" fill="white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{appName}</h1>
            <p className="text-xs text-slate-400">{tagline}</p>
          </div>
        </div>
        
        {/* Recording status indicator */}
        {isRecording && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-error-500/10 border border-error-500/20 rounded-lg">
            <Circle 
              className={`w-2 h-2 ${isPaused ? 'text-warning-500' : 'text-error-500 animate-pulse'}`} 
              fill="currentColor"
            />
            <span className="text-xs font-medium">
              {isPaused ? 'Paused' : 'Recording'}
            </span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`
                w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group
                ${isActive 
                  ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-medium' 
                  : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
                }
              `}
            >
              <Icon className={`w-5 h-5 ${isActive ? '' : 'group-hover:scale-110 transition-transform'}`} />
              <div className="flex-1 text-left">
                <div className="font-medium">{item.label}</div>
                <div className={`text-xs ${isActive ? 'text-primary-100' : 'text-slate-500'}`}>
                  {item.description}
                </div>
              </div>
              {item.badge !== undefined && (
                <span className={`
                  px-2 py-0.5 text-xs font-bold rounded-full
                  ${isActive 
                    ? 'bg-white/20 text-white' 
                    : 'bg-primary-500/20 text-primary-400'
                  }
                `}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer actions */}
      <div className="p-4 border-t border-slate-700/50">
        <button
          onClick={toggleWindowSize}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-slate-700/50 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-all group"
        >
          <ExternalLink className="w-4 h-4 group-hover:scale-110 transition-transform" />
          <span className="text-sm font-medium">Toggle Size</span>
        </button>
      </div>
    </aside>
  );
}
