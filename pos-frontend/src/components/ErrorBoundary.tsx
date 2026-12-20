import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('POS ErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-cafe-bg flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-surface p-6 text-center space-y-4 shadow-xl">
            <div className="w-12 h-12 mx-auto rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
              <AlertTriangle size={22} />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-black tracking-tight text-cafe-black">
                {this.props.fallbackTitle || 'Something went wrong'}
              </h2>
              <p className="text-xs text-cafe-grey break-words">{this.state.message}</p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold transition-colors cursor-pointer"
              >
                <RotateCcw size={14} />
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center px-4 h-10 rounded-xl border border-cafe-border bg-cafe-bg text-cafe-black hover:bg-cafe-hover text-xs font-bold transition-colors cursor-pointer"
              >
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

