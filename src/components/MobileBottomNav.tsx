import { Compass, Heart, Home, Scissors } from 'lucide-react';

interface MobileBottomNavProps {
  activeSection: 'home' | 'catalog' | 'bespoke' | 'wishlist';
  wishlistCount: number;
  onHome: () => void;
  onOpenCategories: () => void;
  onOpenBespoke: () => void;
  onOpenWishlist: () => void;
}

export function MobileBottomNav({
  activeSection,
  wishlistCount,
  onHome,
  onOpenCategories,
  onOpenBespoke,
  onOpenWishlist,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed bottom-0 inset-x-0 z-40 h-14 md:hidden bg-[#FAF7F2]/96 border-t border-[#2E221B]/12 grid grid-cols-4"
    >
      <button
        type="button"
        onClick={onHome}
        className={`flex flex-col items-center justify-center gap-0.5 text-[10px] tracking-[0.06em] transition-colors ${
          activeSection === 'home' ? 'text-[#8B5A2B] font-medium' : 'text-[#6A5A4E]'
        }`}
      >
        <Home className="w-[18px] h-[18px]" strokeWidth={1.6} />
        <span>Home</span>
      </button>

      <button
        type="button"
        onClick={onOpenCategories}
        className={`flex flex-col items-center justify-center gap-0.5 text-[10px] tracking-[0.06em] transition-colors ${
          activeSection === 'catalog' ? 'text-[#8B5A2B] font-medium' : 'text-[#6A5A4E]'
        }`}
      >
        <Compass className="w-[18px] h-[18px]" strokeWidth={1.6} />
        <span>Collections</span>
      </button>

      <button
        type="button"
        onClick={onOpenBespoke}
        className={`flex flex-col items-center justify-center gap-0.5 text-[10px] tracking-[0.06em] transition-colors ${
          activeSection === 'bespoke' ? 'text-[#8B5A2B] font-medium' : 'text-[#6A5A4E]'
        }`}
      >
        <Scissors className="w-[18px] h-[18px]" strokeWidth={1.6} />
        <span>Bespoke</span>
      </button>

      <button
        type="button"
        onClick={onOpenWishlist}
        className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] tracking-[0.06em] transition-colors ${
          activeSection === 'wishlist' ? 'text-[#8B5A2B] font-medium' : 'text-[#6A5A4E]'
        }`}
      >
        <Heart className="w-[18px] h-[18px]" strokeWidth={1.6} />
        <span>Saved{wishlistCount > 0 ? ` (${wishlistCount})` : ''}</span>
      </button>
    </nav>
  );
}
