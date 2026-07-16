/**
 * Tab navigation component
 */

import { List, Code, Settings, Database } from 'lucide-react';

export type TabType = 'actions' | 'variables' | 'export' | 'suites' | 'settings';

interface TabNavigationProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  actionsCount: number;
}

export function TabNavigation({ activeTab, onTabChange, actionsCount }: TabNavigationProps) {
  const tabs = [
    { id: 'actions' as TabType, label: 'Actions', icon: List, badge: actionsCount },
    { id: 'variables' as TabType, label: 'Data-driven', icon: Database },
    { id: 'export' as TabType, label: 'Export', icon: Code },
    { id: 'settings' as TabType, label: 'Settings', icon: Settings }
  ];

  return (
    <nav className="bg-white border-b border-gray-200 flex-shrink-0">
      <div className="flex">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`
                flex-1 flex items-center justify-center gap-2 px-6 py-4 font-medium transition-colors relative
                ${isActive 
                  ? 'text-primary-600 border-b-2 border-primary-600' 
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }
              `}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className={`
                  ml-1 px-2 py-0.5 text-xs font-semibold rounded-full
                  ${isActive 
                    ? 'bg-primary-100 text-primary-700' 
                    : 'bg-gray-200 text-gray-700'
                  }
                `}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
