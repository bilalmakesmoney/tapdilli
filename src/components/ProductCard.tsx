import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import type { Product } from '../types/store';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../utils/commerce';
import { SkinArtworkMedia } from './SkinArtworkMedia';

interface ProductCardProps {
  product: Product;
  showQuickAdd?: boolean;
}

export function ProductCard({ product, showQuickAdd = true }: ProductCardProps) {
  const { addToCart } = useStore();
  const [hovered, setHovered] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const primaryImage = product.images[0] || '';
  const secondaryImage =
    product.images[1] && product.images[1] !== primaryImage ? product.images[1] : '';
  const activeImage = hovered && secondaryImage ? secondaryImage : primaryImage;
  const outOfStock = product.inventory <= 0;
  const defaultVariant = product.variants[0] || 'Matte Vinyl (Full Cover)';
  const isDefaultHalfChip = defaultVariant.toLowerCase().includes('half');

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (outOfStock) return;
    addToCart(product, defaultVariant, 1, true);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article
      className="group flex flex-col bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#670626]/40"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="p-2.5 pb-0">
        <Link
          to={`/product/${product.slug}`}
          className="relative aspect-[4/3] w-full overflow-hidden bg-[#FFDDE2]/45 rounded-xl block"
        >
          <SkinArtworkMedia
            src={activeImage}
            alt={product.name}
            title={product.name}
            subtitle={product.subtitle}
            accentColor={product.cardAccentColor}
            halfChip={isDefaultHalfChip}
            hoverZoom
          />
        </Link>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#7A1F3C]">
            {product.badge && (
              <>
                <span className="font-semibold text-[#670626]">{product.badge}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="capitalize">{product.categorySlug}</span>
            <span aria-hidden="true">·</span>
            <span>{outOfStock ? 'Sold Out' : 'In Stock'}</span>
          </div>

          <Link to={`/product/${product.slug}`} className="block mt-1.5">
            <h3 className="font-display text-[17px] font-semibold text-[#670626] group-hover:underline transition-colors leading-snug">
              {product.name}
            </h3>
            <p className="text-xs text-[#4E0A20] mt-0.5 line-clamp-1">
              {product.subtitle}
            </p>
          </Link>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#670626]/10">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-tabular text-[15px] font-semibold text-[#670626]">
              {formatInr(product.priceInr)}
            </span>
            {product.originalPriceInr && product.originalPriceInr > product.priceInr && (
              <span className="font-mono-tabular text-xs text-[#7A1F3C]/75 line-through">
                {formatInr(product.originalPriceInr)}
              </span>
            )}
          </div>

          {showQuickAdd && (
            <button
              type="button"
              disabled={outOfStock}
              onClick={handleQuickAdd}
              aria-label={`Quick add ${product.name} to bag`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#670626] text-[#FFF5F7] hover:bg-[#4B041B] disabled:bg-[#FFDDE2]/60 disabled:text-[#7A1F3C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Added
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {outOfStock ? 'Sold Out' : 'Quick Add'}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
