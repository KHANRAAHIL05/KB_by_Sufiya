import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { formatCAD, type Product } from '../lib/catalog';
import { AtelierPlate } from './AtelierPlate';

interface WishlistDrawerProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onRemove: (productId: string) => void;
  onMoveToBag: (product: Product) => void;
}

export function WishlistDrawer({
  open,
  products,
  onClose,
  onRemove,
  onMoveToBag,
}: WishlistDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Saved pieces"
    >
      <div
        className="absolute inset-0 bg-[#231914]/55 animate-overlay-fade"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-md h-full bg-[#FAF7F2] border-l border-[#2E221B]/14 flex flex-col animate-drawer-right shadow-2xl">
        <div className="px-6 py-5 border-b border-[#2E221B]/12 flex items-center justify-between">
          <h2 className="font-display text-2xl font-normal text-[#2E221B]">
            Saved Pieces ({products.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved pieces"
            className="w-10 h-10 -mr-2 flex items-center justify-center text-[#6A5A4E] hover:text-[#2E221B] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.6} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {products.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <Heart className="w-9 h-9 text-[#8B5A2B]/55 mb-4" strokeWidth={1.25} />
              <p className="font-display text-2xl text-[#2E221B]">No saved pieces yet</p>
              <p className="mt-2 text-xs text-[#6A5A4E] max-w-xs leading-relaxed">
                Save your favorite bridal lehengas, salwar suits, palazzo sets, and Anarkali
                gowns to compare later.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="flex gap-4 pb-5 border-b border-[#2E221B]/10"
                >
                  <div className="w-20 h-24 shrink-0 overflow-hidden bg-[#EFE7DC]">
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover ${product.imagePosition ?? 'object-center'}`}
                      />
                    ) : (
                      <AtelierPlate
                        motif={product.motif}
                        colorName={product.colorName}
                        colorHex={product.colorHex}
                        subcategory={product.subcategory}
                        title={product.name}
                        className="p-1"
                      />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-lg text-[#2E221B] leading-snug line-clamp-2">
                        {product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remove ${product.name} from saved pieces`}
                        className="p-1 text-[#847366] hover:text-red-700 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-[#8B5A2B] tabular-nums">
                      {formatCAD(product.price)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onMoveToBag(product)}
                      className="mt-auto pt-2 inline-flex items-center gap-1.5 text-xs text-[#2E221B] hover:text-[#8B5A2B] transition-colors cursor-pointer self-start"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>Move to Bag</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
