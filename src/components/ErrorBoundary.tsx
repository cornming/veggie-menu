import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || '畫面載入時發生未預期錯誤',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('應用程式未捕捉錯誤：', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="main-container">
          <div className="card stack-md" style={{ maxWidth: '540px', margin: '2rem auto' }}>
            <h1 style={{ fontSize: '1.3rem' }}>哎呀，畫面暫時出了一點問題</h1>
            <p className="help-text" style={{ margin: 0 }}>
              {this.state.message}
            </p>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                重新載入頁面
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.href = '/';
                }}
              >
                回到首頁
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
