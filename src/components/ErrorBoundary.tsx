import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9F8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E8E5] rounded-2xl p-8">
            <h1 className="text-xl font-semibold text-[#132320] mb-2">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#4E615D] leading-relaxed mb-6">
              We caught a workspace error before it could affect your saved records. Reload the page or sign back in to continue.
            </p>
            <pre className="text-xs font-mono bg-[#F7F9F8] border border-[#E2E8E5] rounded-lg p-3 text-[#4E615D] overflow-x-auto mb-6">
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] transition-colors"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
