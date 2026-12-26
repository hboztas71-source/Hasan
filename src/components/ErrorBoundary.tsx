import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Beklenmeyen bir uygulama hatası oluştu.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ROYALORA VİP ErrorBoundary caught an error:', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07080f] text-[#f5f3ef] flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl bg-[#101529] border border-[#f5c542]/35 p-6 sm:p-8 text-center shadow-2xl">
            <div className="font-display text-2xl font-extrabold text-[#f5c542] mb-2">
              ROYALORA VİP
            </div>
            <h1 className="text-lg font-bold text-white mb-2">
              Uygulama açılırken bir hata oluştu
            </h1>
            <p className="text-sm text-[#a8b0c6] mb-4 leading-relaxed">
              Lütfen sayfayı yenileyerek tekrar dene. Sorun devam ederse teknik detay aşağıdadır.
            </p>
            {this.state.errorMessage && (
              <div className="rounded-xl bg-[#07080f] border border-[#fb7185]/35 px-4 py-3 text-xs text-[#fda4af] font-mono break-words text-left mb-5">
                {this.state.errorMessage}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#fde68a] to-[#f5c542] text-[#171003] font-semibold text-sm hover:brightness-105 transition cursor-pointer"
            >
              Sayfayı Yenile
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
