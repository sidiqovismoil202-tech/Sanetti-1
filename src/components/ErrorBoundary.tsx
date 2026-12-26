import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "Kutilmagan xatolik yuz berdi.",
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = "Ilovada kutilmagan xatolik yuz berdi. Sahifani yangilab ko'ring.";
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = "Ushbu amalni bajarish uchun ruxsat yetarli emas.";
      } else if (this.state.message.includes('Quota exceeded')) {
        friendly = "Bugungi bepul baza limiti tugadi. Ertangi kunda yana urinib ko'ring.";
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] px-4">
          <div className="max-w-md w-full bg-white border border-zinc-200 p-8 text-center">
            <h1 className="font-display text-3xl text-zinc-900 mb-3">Sanetti</h1>
            <p className="text-sm text-zinc-600 mb-6 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
