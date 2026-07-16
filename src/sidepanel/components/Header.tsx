/**
 * Header component with app branding and window controls
 */

import { ExternalLink } from 'lucide-react';

export function Header() {
  const openInNewWindow = () => {
    chrome.windows.create({
      url: chrome.runtime.getURL('src/sidepanel/index.html'),
      type: 'popup',
      width: 900,
      height: 700,
      focused: true
    });
    // Close current popup
    window.close();
  };

  return (
    <header className="bg-gradient-to-r from-primary-600 to-primary-500 text-white p-4 shadow-lg flex-shrink-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
            <svg 
              className="w-6 h-6 text-primary-600" 
              fill="currentColor" 
              viewBox="0 0 24 24"
            >
              <circle cx="12" cy="12" r="3" />
              <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold">FlowMint Recorder</h1>
            <p className="text-sm text-primary-100">Modern browser action recorder</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={openInNewWindow}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
            title="Open in new window"
          >
            <ExternalLink className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
