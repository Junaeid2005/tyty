import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F7F4] text-[#101211] flex items-center justify-center px-6">
          <div className="max-w-md w-full border border-[#E5E7E4] bg-white p-8">
            <p className="font-label text-[11px] text-[#008F5A] mb-3">EMEREX / RECOVERY</p>
            <h1 className="font-display-condensed text-3xl mb-3">Something went wrong</h1>
            <p className="text-sm text-[#101211]/70 mb-6 leading-relaxed">
              We hit a temporary issue while rendering this page. Your shopping cart is safely preserved.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="w-full min-h-[44px] bg-[#101211] text-white font-nav-wide text-xs uppercase px-5 py-3 hover:bg-[#008F5A] transition-colors"
            >
              Return to Store
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
