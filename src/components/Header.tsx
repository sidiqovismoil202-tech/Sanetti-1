import { Home, ShoppingBag, Shirt, Layers, ClipboardList } from 'lucide-react';
import type { AppView } from '../types';

interface HeaderProps {
  view: AppView;
  cartCount: number;
  onNavigate: (view: AppView) => void;
  onOpenCart: () => void;
}

export function Header({ view, cartCount, onNavigate, onOpenCart }: HeaderProps) {
  const isHome = view.page === 'home';
  const isShirts = view.page === 'category' && view.category === 'koylaklar';
  const isJackets = view.page === 'category' && view.category === 'kurtkalar';
  const isOrders = view.page === 'my-orders';

  const navLinkClass = (active: boolean) =>
    `text-sm whitespace-nowrap shrink-0 transition-colors py-1 border-b ${
      active
        ? 'text-zinc-900 font-medium border-zinc-900'
        : 'text-zinc-500 border-transparent hover:text-zinc-900'
    }`;

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-md border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sanetti
          </button>

          <nav className="hidden md:flex items-center gap-7">
            <button type="button" onClick={() => onNavigate({ page: 'home' })} className={`${navLinkClass(isHome)} cursor-pointer`}>
              Bosh sahifa
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'category', category: 'koylaklar' })}
              className={`${navLinkClass(isShirts)} cursor-pointer`}
            >
              Ko'ylaklar
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'category', category: 'kurtkalar' })}
              className={`${navLinkClass(isJackets)} cursor-pointer`}
            >
              Kurtkalar
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'my-orders' })}
              className={`${navLinkClass(isOrders)} cursor-pointer`}
            >
              Buyurtmalarim
            </button>
          </nav>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white text-xs sm:text-sm font-medium hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Savat</span>
            <span className="tabular-nums opacity-90">({cartCount})</span>
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation (compact 56px, well under 15% cap with 56px header) */}
      <nav
        aria-label="Asosiy menyu"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-[44px] ${
              isHome ? 'text-zinc-900 font-semibold' : 'text-zinc-500'
            }`}
          >
            <Home className="w-5 h-5 stroke-[1.7]" />
            <span>Bosh</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'category', category: 'koylaklar' })}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-[44px] ${
              isShirts ? 'text-zinc-900 font-semibold' : 'text-zinc-500'
            }`}
          >
            <Shirt className="w-5 h-5 stroke-[1.7]" />
            <span>Ko'ylaklar</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'category', category: 'kurtkalar' })}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-[44px] ${
              isJackets ? 'text-zinc-900 font-semibold' : 'text-zinc-500'
            }`}
          >
            <Layers className="w-5 h-5 stroke-[1.7]" />
            <span>Kurtkalar</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'my-orders' })}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-[44px] ${
              isOrders ? 'text-zinc-900 font-semibold' : 'text-zinc-500'
            }`}
          >
            <ClipboardList className="w-5 h-5 stroke-[1.7]" />
            <span>Buyurtma</span>
          </button>
        </div>
      </nav>
    </>
  );
}
