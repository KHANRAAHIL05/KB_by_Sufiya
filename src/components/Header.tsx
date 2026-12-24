import {Show,UserButton} from '@clerk/react';
import {Owner} from '../Owner';
import { Film, Menu, Settings2, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';

interface HeaderProps {
  bagCount: number;
  activeNav: 'home' | 'bespoke';
  onNavigateHome: () => void;
  onSelectCollections: () => void;
  onOpenBespoke: () => void;
  onOpenBag: () => void;
  onOpenMobileMenu: () => void;
  onOpenHeroMedia: () => void;
  onOpenStoreManager: () => void;
}

export function Header({
  bagCount,
  activeNav,
  onNavigateHome,
  onSelectCollections,
  onOpenBespoke,
  onOpenBag,
  onOpenMobileMenu,
  onOpenHeroMedia,
  onOpenStoreManager,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 h-14 md:h-[72px] transition-all duration-300 ${
        scrolled
          ? 'bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#2E221B]/12 text-[#2E221B]'
          : 'bg-gradient-to-b from-[#231914]/45 to-transparent text-[#FAF7F2] md:bg-none md:bg-[#F4EDE4]/90 md:text-[#2E221B] md:border-b md:border-[#2E221B]/8'
      }`}
    >
      {/* Desktop 3-Zone Top Bar — crisp warm espresso ink over alabaster canvas */}
      <div className="hidden md:flex max-w-[1440px] mx-auto h-full px-8 lg:px-12 items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="font-display text-2xl lg:text-[27px] font-medium tracking-[0.04em] whitespace-nowrap shrink-0 transition-opacity hover:opacity-80 text-[#2E221B]"
        >
          KB by Sufiya
        </a>

        <nav aria-label="Primary" className="flex items-center gap-9 text-[13px] tracking-[0.05em] text-[#2E221B]">
          <button
            type="button"
            onClick={onSelectCollections}
            data-active={activeNav === 'home'}
            className="royal-link whitespace-nowrap shrink-0 cursor-pointer opacity-90 hover:opacity-100"
          >
            Collections
          </button>
          <button
            type="button"
            onClick={onOpenBespoke}
            data-active={activeNav === 'bespoke'}
            className="royal-link whitespace-nowrap shrink-0 cursor-pointer opacity-90 hover:opacity-100"
          >
            Bespoke
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
<Show when="signed-out"><a href="/sign-in" className="text-xs whitespace-nowrap">Sign in</a></Show>
          <Show when="signed-in"><UserButton/></Show>
          <Owner>          <button
            type="button"
            onClick={onOpenStoreManager}
            aria-label="Manage products, stock, and PDF guide"
            title="Manage Store"
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-[#2E221B]/18 text-[#2E221B] hover:border-[#8B5A2B] hover:text-[#8B5A2B] bg-white/60"
          >
            <Settings2 className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Manage</span>
          </button>
          <button
            type="button"
            onClick={onOpenHeroMedia}
            aria-label="Edit hero background video"
            title="Hero Video"
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-[#2E221B]/18 text-[#2E221B] hover:border-[#8B5A2B] hover:text-[#8B5A2B] bg-white/60"
          >
            <Film className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Hero Video</span>
          </button>
</Owner>
          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Open shopping bag with ${bagCount} items`}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium tracking-[0.06em] transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-[#2E221B] text-[#FAF7F2] hover:bg-[#47342A]"
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.7} />
            <span className="tabular-nums">Bag ({bagCount})</span>
          </button>
        </div>
      </div>

      {/* Mobile Compact Header */}
      <div className="flex md:hidden h-full px-4 items-center justify-between">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open category sidebar"
          className="w-11 h-11 -ml-2 flex items-center justify-center transition-opacity hover:opacity-80"
        >
          <Menu className="w-5 h-5" strokeWidth={1.6} />
        </button>

        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="font-display text-xl font-medium tracking-[0.04em] whitespace-nowrap"
        >
          KB by Sufiya
        </a>

        <button
          type="button"
          onClick={onOpenBag}
          aria-label={`Open shopping bag with ${bagCount} items`}
          className="relative w-11 h-11 -mr-2 flex items-center justify-center transition-opacity hover:opacity-80"
        >
          <ShoppingBag className="w-5 h-5" strokeWidth={1.6} />
          {bagCount > 0 && (
            <span className="absolute top-1.5 right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[#8B5A2B] text-[#FAF7F2] text-[10px] font-semibold tabular-nums">
              {bagCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
