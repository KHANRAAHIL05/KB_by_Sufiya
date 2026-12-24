import { Heart, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { formatCAD, type Product } from '../lib/catalog';
import { AtelierPlate } from './AtelierPlate';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onSelect: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onSelect,
  onToggleWishlist,
  onQuickAdd,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(product.image) && !imgFailed;
  const outOfStock = product.stockCount <= 0;

  return (
    <article className="group flex flex-col">
      {/* Borderless 3:4 editorial gallery container (inspired by elegantbytjs.ca) */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#EFE7DC]">
        <button
          type="button"
          onClick={() => onSelect(product)}
          aria-label={`View details for ${product.name}`}
          className="block w-full h-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8B5A2B]"
        >
          {showImage ? (
            <img
              src={product.image}
              alt={`${product.name} — ${product.subcategory} in ${product.colorName}`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
                outOfStock ? 'opacity-65 grayscale-[25%]' : ''
              } ${product.imagePosition ?? 'object-center'}`}
            />
          ) : (
            <AtelierPlate
              motif={product.motif}
              colorName={product.colorName}
              colorHex={product.colorHex}
              subcategory={product.subcategory}
              title={product.name}
            />
          )}
        </button>

        {/* Quiet Out of Stock strip when unavailable */}
        {outOfStock && (
          <div className="absolute inset-x-0 bottom-0 py-2 px-3 bg-[#2E221B]/88 text-[#FAF7F2] text-center text-[11px] tracking-[0.16em]">
            Out of Stock
          </div>
        )}

        {/* Quiet wishlist toggle icon */}
        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={`${isWishlisted ? 'Remove' : 'Save'} ${product.name} ${isWishlisted ? 'from' : 'to'} wishlist`}
          className={`absolute top-3 right-3 w-9 h-9 flex items-center justify-center transition-colors cursor-pointer ${
            isWishlisted
              ? 'bg-[#2E221B] text-[#FAF7F2]'
              : 'bg-[#FAF7F2]/88 text-[#2E221B] hover:bg-[#FAF7F2]'
          }`}
        >
          <Heart className="w-4 h-4" strokeWidth={1.6} fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>

        {/* Subtle desktop hover quick-add strip (in-stock items only) */}
        {!outOfStock && (
          <button
            type="button"
            onClick={() => onQuickAdd(product)}
            aria-label={`Quick add ${product.name} to bag`}
            className="hidden md:flex absolute inset-x-0 bottom-0 py-3 px-4 items-center justify-center gap-2 bg-[#FAF7F2]/94 text-xs tracking-[0.1em] text-[#2E221B] hover:bg-[#2E221B] hover:text-[#FAF7F2] transition-all duration-300 translate-y-full group-hover:translate-y-0 focus-visible:translate-y-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Quick Add</span>
          </button>
        )}
      </div>

      {/* Minimal unboxed editorial caption beneath frame */}
      <div className="pt-3.5 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#847366]">
          <span className="truncate">{product.fabric}</span>
          <span className="text-right">
            {outOfStock ? 'Restocking / Custom Order' : product.sizes.join(" · ")}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="text-left font-display text-lg sm:text-[1.28rem] leading-snug font-medium text-[#2E221B] group-hover:text-[#8B5A2B] transition-colors cursor-pointer line-clamp-2"
        >
          {product.name}
        </button>

        <div className="flex items-baseline gap-2.5">
          <span className="text-sm font-medium text-[#2E221B] tabular-nums">
            {formatCAD(product.price)}
          </span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-xs text-[#847366] line-through tabular-nums">
              {formatCAD(product.compareAtPrice)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
