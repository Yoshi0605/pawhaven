'use client';

import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f6f3fa] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-violet-200 rounded-2xl p-8 text-center shadow-sm animate-fade-up">
            <h2 className="text-xl font-bold text-zinc-950 mb-2">Something went wrong</h2>
            <p className="text-sm text-zinc-700 mb-6">
              We ran into a connection or permission issue while loading this view. Please refresh the page and try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-violet-800 hover:bg-violet-900 text-white text-sm font-semibold rounded-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
            >
              Refresh Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
