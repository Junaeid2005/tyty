import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ExternalLink, X } from 'lucide-react';
import { useStore } from '../lib/storeContext';
import { Product } from '../lib/types';
import { formatBDT, getEffectivePrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

export const JerseyRail: React.FC = () => {
  const {
    products,
    settings,
    navigate,
    addToCart,
    railScrollPosRef,
    reducedMotion,
    showToast,
  } = useStore();

  const railProducts = useMemo(() => {
    const flagged = products.filter((p) => p.showOnRail && p.status === 'published');
    return flagged.length > 0 ? flagged : products.filter((p) => p.status === 'published').slice(0, 6);
  }, [products]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [hasSwiped, setHasSwiped] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [imageSide, setImageSide] = useState<'front' | 'back'>('front');
  const [cursorLabel, setCursorLabel] = useState<{ text: string; x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragState = useRef<{ startX: number; scrollLeft: number; moved: boolean }>({
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const selectedProduct: Product | null = useMemo(
    () => railProducts.find((p) => p.id === selectedId) || null,
    [railProducts, selectedId]
  );

  // Restore saved rail scroll position
  useEffect(() => {
    const el = scrollRef.current;
    if (el && railScrollPosRef.current > 0) {
      el.scrollLeft = railScrollPosRef.current;
    }
  }, [railScrollPosRef]);

  // Close rail focus overlay on Browser Back / Escape
  useEffect(() => {
    const onPopState = () => {
      const hasPreview = new URLSearchParams(window.location.search).has('rail');
      if (!hasPreview) {
        setSelectedId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedId) {
        closeProductOverlay();
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedId]);

  // Prevent background scroll when mobile full-screen sheet is open
  useEffect(() => {
    if (!selectedProduct) return;
    const isMobile = window.innerWidth < 768;
    if (isMobile) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [selectedProduct]);

  const openProductOverlay = (product: Product) => {
    setSelectedId(product.id);
    setImageSide('front');
    const firstInStock = product.variants.find((v) => v.stock > 0) || product.variants[0];
    setSelectedSize(firstInStock?.size || '');
    setSelectedColor(firstInStock?.color || '');
    // Push history entry so Back closes the overlay first
    const url = new URL(window.location.href);
    url.searchParams.set('rail', product.slug);
    window.history.pushState({ railOverlay: product.slug }, '', url.toString());
  };

  const closeProductOverlay = () => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('rail')) {
      window.history.back();
    } else {
      setSelectedId(null);
    }
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    railScrollPosRef.current = el.scrollLeft;
    if (!hasSwiped && el.scrollLeft > 12) {
      setHasSwiped(true);
    }
  };

  const scrollByAmount = (delta: number) => {
    const el = scrollRef.current;
    if (!el) return;
    setHasSwiped(true);
    el.scrollBy({ left: delta, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  // Desktop drag-to-scroll on rail
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = scrollRef.current;
    if (!el) return;
    setIsDragging(true);
    dragState.current = { startX: e.clientX, scrollLeft: el.scrollLeft, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && !selectedProduct) {
      const target = e.target as HTMLElement;
      const isGarment = Boolean(target.closest('[data-garment="true"]'));
      setCursorLabel({
        text: isDragging ? 'DRAG' : isGarment ? 'VIEW' : 'DRAG',
        x: e.clientX,
        y: e.clientY,
      });
    }
    if (!isDragging || e.pointerType !== 'mouse') return;
    const el = scrollRef.current;
    if (!el) return;
    const dx = e.clientX - dragState.current.startX;
    if (Math.abs(dx) > 6) dragState.current.moved = true;
    el.scrollLeft = dragState.current.scrollLeft - dx;
  };

  const onPointerUp = () => {
    setIsDragging(false);
  };

  const selectedVariant = useMemo(() => {
    if (!selectedProduct) return null;
    return (
      selectedProduct.variants.find(
        (v) => v.size === selectedSize && (!selectedColor || v.color === selectedColor)
      ) || null
    );
  }, [selectedProduct, selectedSize, selectedColor]);

  const frontImage = useMemo(() => {
    if (!selectedProduct) return undefined;
    return (
      selectedProduct.images.find((i) => i.role === 'cutout' || i.role === 'front') ||
      selectedProduct.images[0]
    );
  }, [selectedProduct]);

  const backImage = useMemo(() => {
    if (!selectedProduct) return undefined;
    return selectedProduct.images.find((i) => i.role === 'back');
  }, [selectedProduct]);

  const uniqueColors = useMemo(() => {
    if (!selectedProduct) return [];
    const seen = new Map<string, string>();
    for (const v of selectedProduct.variants) {
      if (!seen.has(v.color)) seen.set(v.color, v.colorHex);
    }
    return Array.from(seen.entries()).map(([color, hex]) => ({ color, hex }));
  }, [selectedProduct]);

  const sizesForColor = useMemo(() => {
    if (!selectedProduct) return [];
    return selectedProduct.variants.filter((v) => !selectedColor || v.color === selectedColor);
  }, [selectedProduct, selectedColor]);

  const handleAddOrBuy = (buyNow: boolean, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!selectedProduct) return;
    if (!selectedSize || !selectedVariant) {
      showToast('Please select a size first');
      return;
    }
    if (selectedVariant.stock <= 0) {
      showToast('This size is currently out of stock');
      return;
    }
    const unitPrice = getEffectivePrice(selectedProduct.price, selectedProduct.salePrice);
    addToCart(
      {
        productId: selectedProduct.id,
        slug: selectedProduct.slug,
        name: selectedProduct.name,
        imageUrl: frontImage?.url || '',
        size: selectedVariant.size,
        color: selectedVariant.color,
        colorHex: selectedVariant.colorHex,
        sku: selectedVariant.sku,
        unitPrice,
        quantity: 1,
      },
      e.currentTarget
    );
    if (buyNow) {
      setSelectedId(null);
      navigate({ view: 'checkout' });
    }
  };

  return (
    <section
      aria-label="The Jersey Rail showroom"
      className="relative bg-[#F7F7F4] border-b border-[#E5E7E4] overflow-hidden pt-6 md:pt-10 pb-8 md:pb-12"
    >
      {/* Top quiet header row */}
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 flex items-center justify-between gap-4 mb-5 md:mb-8">
        <p className="font-label text-[10px] md:text-[11px] text-[#101211]/65 truncate">
          {settings.railKicker || 'EMEREX / SPORTSWEAR COLLECTION'}
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1 mr-3">
            <button
              type="button"
              onClick={() => scrollByAmount(-360)}
              aria-label="Scroll rail left"
              className="w-10 h-10 border border-[#E5E7E4] bg-white flex items-center justify-center hover:border-[#101211] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(360)}
              aria-label="Scroll rail right"
              className="w-10 h-10 border border-[#E5E7E4] bg-white flex items-center justify-center hover:border-[#101211] transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => navigate({ view: 'shop' })}
            className="min-h-[44px] font-nav-wide text-[11px] uppercase text-[#101211] border-b-2 border-[#008F5A] hover:text-[#008F5A] transition-colors whitespace-nowrap shrink-0"
          >
            Shop All
          </button>
        </div>
      </div>

      {/* Physical metallic rail + garments hanging directly in space */}
      <div
        className="relative"
        onMouseLeave={() => {
          setCursorLabel(null);
          setIsDragging(false);
        }}
      >
        {/* Continuous metallic rail bar aligned to hanger hooks */}
        <div
          aria-hidden="true"
          className="metallic-rail w-full absolute top-[26px] md:top-[30px] left-0 right-0 z-10 pointer-events-none"
        />

        {/* Horizontal swipe/drag track */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`flex gap-2 md:gap-6 overflow-x-auto no-scrollbar px-4 md:px-10 pt-2 pb-4 snap-x snap-mandatory md:snap-none touch-pan-x ${
            isDragging ? 'cursor-grabbing' : 'md:cursor-grab'
          }`}
        >
          {railProducts.map((product, idx) => {
            const img = product.images.find((i) => i.role === 'cutout' || i.role === 'front') || product.images[0];
            const effective = getEffectivePrice(product.price, product.salePrice);
            const hasSale = typeof product.salePrice === 'number' && product.salePrice > 0 && product.salePrice < product.price;
            const totalStock = product.variants.reduce((acc, v) => acc + v.stock, 0);
            const isFocused = selectedId === product.id;
            const isDimmed = selectedId !== null && !isFocused;

            return (
              <button
                key={product.id}
                type="button"
                data-garment="true"
                onClick={() => {
                  if (dragState.current.moved) {
                    dragState.current.moved = false;
                    return;
                  }
                  openProductOverlay(product);
                }}
                className={`hanger-item snap-start shrink-0 group text-left relative focus-visible:outline-2 focus-visible:outline-[#008F5A] ${
                  'w-[42vw] sm:w-[30vw] md:w-[23vw] lg:w-[20vw] min-w-[148px] max-w-[290px]'
                } ${isDimmed ? 'opacity-35 scale-[0.97]' : 'opacity-100'} ${
                  isFocused ? 'scale-[1.03] z-20' : ''
                }`}
                aria-label={`Inspect ${product.name}, ${formatBDT(effective)}`}
              >
                {/* Hanger connector ring */}
                <div className="relative h-[220px] sm:h-[270px] md:h-[340px] lg:h-[380px] flex items-start justify-center pt-1">
                  <SafeImage
                    src={img?.url}
                    alt={img?.alt || product.name}
                    loading={idx < 4 ? 'eager' : 'lazy'}
                    decoding="async"
                    blendMultiply
                    className="w-full h-full object-contain object-top select-none pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>

                {/* Unboxed quiet caption directly below hanging garment */}
                <div className="pt-2 px-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-label text-[#101211]/55">
                    <span className="truncate">{product.categoryName}</span>
                    {totalStock <= 0 ? (
                      <span className="text-[#B91C1C]">Sold out</span>
                    ) : hasSale ? (
                      <span className="text-[#008F5A]">Sale</span>
                    ) : null}
                  </div>
                  <p className="text-[13px] md:text-[14px] font-semibold text-[#101211] leading-snug truncate group-hover:text-[#008F5A] transition-colors">
                    {product.name}
                  </p>
                  <div className="flex items-baseline gap-2 tabular-nums text-[13px]">
                    <span className="font-semibold text-[#101211]">{formatBDT(effective)}</span>
                    {hasSale && (
                      <span className="text-[11px] text-[#101211]/45 line-through">
                        {formatBDT(product.price)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mobile swipe hint until first swipe */}
        {!hasSwiped && railProducts.length > 2 && (
          <div className="md:hidden flex items-center justify-center gap-2 pt-2 pb-1 text-[10px] font-label text-[#101211]/55">
            <span>Swipe to explore</span>
            <span aria-hidden="true">→</span>
          </div>
        )}
      </div>

      {/* Desktop contextual cursor label (normal cursor remains visible) */}
      {cursorLabel && !selectedProduct && !reducedMotion && (
        <div
          aria-hidden="true"
          className="hidden lg:block fixed z-30 pointer-events-none px-2 py-0.5 bg-[#101211] text-white font-label text-[9px] tracking-[0.14em]"
          style={{
            left: cursorLabel.x + 14,
            top: cursorLabel.y + 14,
          }}
        >
          {cursorLabel.text}
        </div>
      )}

      {/* Oversized condensed headline positioned cleanly below garments (zero overlap) */}
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 pt-6 md:pt-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <h1 className="font-display-condensed text-[clamp(2.8rem,9vw,7.25rem)] uppercase text-[#101211] tracking-[-0.03em] leading-[0.88]">
          {settings.railHeadline || 'THE JERSEY RAIL'}
        </h1>
        <p className="text-xs md:text-sm text-[#101211]/65 max-w-xs leading-relaxed pb-1">
          Select any garment on the rail to inspect fit, fabric, and available sizes — or jump straight to checkout.
        </p>
      </div>

      {/* Expanded Product Inspection Panel (Desktop Drawer / Mobile Full-Screen Sheet) */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-[#101211]/45 flex items-end md:items-center justify-center"
          onClick={closeProductOverlay}
          role="dialog"
          aria-modal="true"
          aria-label={selectedProduct.name}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-full md:h-auto md:max-h-[90vh] md:max-w-4xl bg-[#FFFFFF] border border-[#E5E7E4] flex flex-col overflow-hidden"
          >
            {/* Top bar */}
            <div className="h-14 px-4 md:px-6 border-b border-[#E5E7E4] flex items-center justify-between shrink-0 bg-[#F7F7F4]">
              <button
                type="button"
                onClick={closeProductOverlay}
                className="min-h-[44px] flex items-center gap-2 font-nav-wide text-[11px] uppercase text-[#101211] hover:text-[#008F5A]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Rail</span>
              </button>
              <button
                type="button"
                onClick={closeProductOverlay}
                aria-label="Close product preview"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#101211] hover:text-[#008F5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2">
              {/* Garment image side */}
              <div className="bg-[#F7F7F4] p-6 md:p-8 flex flex-col items-center justify-center relative min-h-[300px] md:min-h-[440px]">
                <SafeImage
                  src={imageSide === 'back' && backImage ? backImage.url : frontImage?.url}
                  alt={selectedProduct.name}
                  blendMultiply
                  className="max-h-[340px] md:max-h-[420px] w-full object-contain"
                />
                {backImage && (
                  <div className="flex items-center border border-[#E5E7E4] bg-white mt-4">
                    <button
                      type="button"
                      onClick={() => setImageSide('front')}
                      className={`min-h-[40px] px-4 font-label text-[10px] ${
                        imageSide === 'front' ? 'bg-[#101211] text-white' : 'text-[#101211]'
                      }`}
                    >
                      Front
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageSide('back')}
                      className={`min-h-[40px] px-4 font-label text-[10px] ${
                        imageSide === 'back' ? 'bg-[#101211] text-white' : 'text-[#101211]'
                      }`}
                    >
                      Back
                    </button>
                  </div>
                )}
              </div>

              {/* Details & Purchase side */}
              <div className="p-5 md:p-8 flex flex-col justify-between gap-6 pb-28 md:pb-8">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 font-label text-[10px] text-[#101211]/55">
                    <span>{selectedProduct.categoryName}</span>
                    {selectedProduct.collectionName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{selectedProduct.collectionName}</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-display-condensed text-3xl md:text-4xl text-[#101211]">
                    {selectedProduct.name}
                  </h2>

                  <div className="flex items-baseline gap-3 tabular-nums">
                    <span className="text-2xl font-bold text-[#101211]">
                      {formatBDT(getEffectivePrice(selectedProduct.price, selectedProduct.salePrice))}
                    </span>
                    {typeof selectedProduct.salePrice === 'number' &&
                      selectedProduct.salePrice > 0 &&
                      selectedProduct.salePrice < selectedProduct.price && (
                        <span className="text-sm text-[#101211]/45 line-through">
                          {formatBDT(selectedProduct.price)}
                        </span>
                      )}
                  </div>

                  <p className="text-sm text-[#101211]/75 leading-relaxed">
                    {selectedProduct.description}
                  </p>

                  <p className="text-xs text-[#101211]/60 border-t border-[#E5E7E4] pt-3">
                    <span className="font-semibold text-[#101211]">Material:</span> {selectedProduct.material}
                  </p>

                  {/* Color selector */}
                  {uniqueColors.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-label text-[10px] text-[#101211]/60">
                        Color: <span className="text-[#101211]">{selectedColor}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {uniqueColors.map((c) => (
                          <button
                            key={c.color}
                            type="button"
                            onClick={() => {
                              setSelectedColor(c.color);
                              const match = selectedProduct.variants.find(
                                (v) => v.color === c.color && v.stock > 0
                              );
                              if (match) setSelectedSize(match.size);
                            }}
                            className={`min-h-[44px] px-3 border flex items-center gap-2 text-xs font-medium transition-colors ${
                              selectedColor === c.color
                                ? 'border-[#101211] bg-[#101211] text-white'
                                : 'border-[#E5E7E4] bg-white text-[#101211] hover:border-[#101211]'
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 border border-black/20 shrink-0"
                              style={{ backgroundColor: c.hex }}
                              aria-hidden="true"
                            />
                            <span>{c.color}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Size selector */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-label text-[10px] text-[#101211]/60">Select Size</span>
                      {selectedVariant && (
                        <span
                          className={`font-medium tabular-nums ${
                            selectedVariant.stock <= 0
                              ? 'text-[#B91C1C]'
                              : selectedVariant.stock <= 5
                                ? 'text-[#B45309]'
                                : 'text-[#008F5A]'
                          }`}
                        >
                          {selectedVariant.stock <= 0
                            ? 'Out of stock'
                            : selectedVariant.stock <= 5
                              ? `Only ${selectedVariant.stock} left`
                              : 'In stock'}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sizesForColor.map((v) => {
                        const isOut = v.stock <= 0;
                        const active = selectedSize === v.size;
                        return (
                          <button
                            key={v.sku}
                            type="button"
                            disabled={isOut}
                            onClick={() => setSelectedSize(v.size)}
                            className={`min-w-[52px] min-h-[44px] px-3 border text-xs font-semibold tabular-nums transition-colors ${
                              isOut
                                ? 'border-[#E5E7E4] text-[#101211]/30 line-through cursor-not-allowed bg-[#F7F7F4]'
                                : active
                                  ? 'border-[#008F5A] bg-[#008F5A] text-white'
                                  : 'border-[#E5E7E4] bg-white text-[#101211] hover:border-[#101211]'
                            }`}
                          >
                            {v.size}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Desktop purchase actions */}
                <div className="hidden md:flex flex-col gap-3 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={!selectedVariant || selectedVariant.stock <= 0}
                      onClick={(e) => handleAddOrBuy(false, e)}
                      className="min-h-[48px] bg-[#101211] text-white font-nav-wide text-xs uppercase px-4 hover:bg-[#008F5A] disabled:bg-[#E5E7E4] disabled:text-[#101211]/40 transition-colors flex items-center justify-center gap-2"
                    >
                      <Check className="w-4 h-4" />
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      disabled={!selectedVariant || selectedVariant.stock <= 0}
                      onClick={(e) => handleAddOrBuy(true, e)}
                      className="min-h-[48px] bg-[#008F5A] text-white font-nav-wide text-xs uppercase px-4 hover:bg-[#007549] disabled:bg-[#E5E7E4] disabled:text-[#101211]/40 transition-colors"
                    >
                      Buy Now
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                      navigate({ view: 'product', slug: selectedProduct.slug });
                    }}
                    className="min-h-[40px] flex items-center justify-center gap-1.5 text-xs font-medium text-[#101211]/70 hover:text-[#008F5A]"
                  >
                    <span>Open Full Product Page</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile sticky purchase bar */}
            <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-[#E5E7E4] p-3 grid grid-cols-2 gap-2.5 z-50">
              <button
                type="button"
                disabled={!selectedVariant || selectedVariant.stock <= 0}
                onClick={(e) => handleAddOrBuy(false, e)}
                className="min-h-[48px] bg-[#101211] text-white font-nav-wide text-[11px] uppercase px-3 disabled:bg-[#E5E7E4] disabled:text-[#101211]/40"
              >
                Add to Cart
              </button>
              <button
                type="button"
                disabled={!selectedVariant || selectedVariant.stock <= 0}
                onClick={(e) => handleAddOrBuy(true, e)}
                className="min-h-[48px] bg-[#008F5A] text-white font-nav-wide text-[11px] uppercase px-3 disabled:bg-[#E5E7E4] disabled:text-[#101211]/40"
              >
                Buy Now
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
