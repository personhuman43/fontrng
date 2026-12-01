import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#F6F4EE] text-[#111111] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#111111]/20 rounded-lg p-6 shadow-sm">
            <h1 className="text-lg font-bold mb-2">Font RNG. encountered an error</h1>
            <p className="text-sm text-[#52525B] mb-4 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-semibold bg-[#111111] text-white rounded-md cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
