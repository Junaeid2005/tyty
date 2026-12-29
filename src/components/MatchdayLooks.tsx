import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useStore } from '../lib/storeContext';
import { Product } from '../lib/types';
import { formatBDT, getEffectivePrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

export const MatchdayLooks: React.FC = () => {
  const { looks, products, settings, addToCart, navigate, reducedMotion, showToast } = useStore();
  const activeLooks = useMemo(() => looks.filter((l) => l.active), [looks]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [modelSide, setModelSide] = useState<'front' | 'back'>('front');
  const [isPaused, setIsPaused] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const sectionRef = useRef<HTMLElement>(null);
  const touchStartX = useRef<number | null>(null);
  const [isInView, setIsInView] = useState(false);

  const safeIndex = activeLooks.length > 0 ? activeIndex % activeLooks.length : 0;
  const currentLook = activeLooks[safeIndex];

  // Pause auto-rotation when off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        setIsInView(entries[0]?.isIntersecting ?? false);
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Optional gentle auto-rotation (paused on user interaction, offscreen, or reduced motion)
  useEffect(() => {
    if (reducedMotion || isPaused || !isInView || activeLooks.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeLooks.length);
      setModelSide('front');
    }, 7000);
    return () => window.clearInterval(id);
  }, [reducedMotion, isPaused, isInView, activeLooks.length]);

  const lookProducts = useMemo(() => {
    if (!currentLook) return [];
    return currentLook.productIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
  }, [currentLook, products]);

  // Initialize default size per product
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const p of lookProducts) {
      const firstAvail = p.variants.find((v) => v.stock > 0) || p.variants[0];
      if (firstAvail) next[p.id] = selectedSizes[p.id] || firstAvail.size;
    }
    setSelectedSizes((prev) => ({ ...next, ...prev }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLook?.id]);

  if (!currentLook) return null;

  const bundleSubtotal = lookProducts.reduce(
    (sum, p) => sum + getEffectivePrice(p.price, p.salePrice),
    0
  );
  const hasBundleDiscount = currentLook.bundleDiscountPercent > 0;
  const bundleSavings = hasBundleDiscount
    ? Math.round((bundleSubtotal * currentLook.bundleDiscountPercent) / 100)
    : 0;
  const bundleTotal = bundleSubtotal - bundleSavings;

  const goPrev = () => {
    setIsPaused(true);
    setModelSide('front');
    setActiveIndex((prev) => (prev - 1 + activeLooks.length) % activeLooks.length);
  };

  const goNext = () => {
    setIsPaused(true);
    setModelSide('front');
    setActiveIndex((prev) => (prev + 1) % activeLooks.length);
  };

  const handleAddSingle = (p: Product, e: React.MouseEvent<HTMLButtonElement>) => {
    const size = selectedSizes[p.id];
    const variant = p.variants.find((v) => v.size === size) || p.variants.find((v) => v.stock > 0);
    if (!variant || variant.stock <= 0) {
      showToast(`Please choose an in-stock size for ${p.name}`);
      return;
    }
    addToCart(
      {
        productId: p.id,
        slug: p.slug,
        name: p.name,
        imageUrl: p.images[0]?.url || '',
        size: variant.size,
        color: variant.color,
        colorHex: variant.colorHex,
        sku: variant.sku,
        unitPrice: getEffectivePrice(p.price, p.salePrice),
        quantity: 1,
      },
      e.currentTarget
    );
  };

  const handleShopLook = (e: React.MouseEvent<HTMLButtonElement>) => {
    setIsPaused(true);
    const chosen: Array<{ product: Product; size: string }> = [];
    for (const p of lookProducts) {
      const size = selectedSizes[p.id];
      const variant = p.variants.find((v) => v.size === size);
      if (!variant || variant.stock <= 0) {
        showToast(`Please select an available size for ${p.name}`);
        return;
      }
      chosen.push({ product: p, size: variant.size });
    }
    for (const { product, size } of chosen) {
      const variant = product.variants.find((v) => v.size === size)!;
      addToCart(
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          imageUrl: product.images[0]?.url || '',
          size: variant.size,
          color: variant.color,
          colorHex: variant.colorHex,
          sku: variant.sku,
          unitPrice: getEffectivePrice(product.price, product.salePrice),
          quantity: 1,
          lookId: hasBundleDiscount ? currentLook.id : undefined,
          lookDiscountPercent: hasBundleDiscount ? currentLook.bundleDiscountPercent : undefined,
        },
        e.currentTarget
      );
    }
    showToast(`Added ${currentLook.title} outfit to your bag`);
  };

  const activePhoto =
    modelSide === 'back' && currentLook.modelBackImage
      ? currentLook.modelBackImage
      : currentLook.modelFrontImage;

  return (
    <section
      ref={sectionRef}
      aria-label="The Matchday Looks lookbook"
      className="bg-[#FFFFFF] border-b border-[#E5E7E4] py-12 md:py-20"
    >
      <div className="max-w-[1440px] mx-auto px-4 md:px-8">
        {/* Header row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 md:mb-12">
          <div>
            <p className="font-label text-[10px] md:text-[11px] text-[#008F5A] mb-2">
              {String(safeIndex + 1).padStart(2, '0')} / {String(activeLooks.length).padStart(2, '0')} · {currentLook.title}
            </p>
            <h2 className="font-display-condensed text-[clamp(2.2rem,5.5vw,4.5rem)] uppercase text-[#101211]">
              {settings.looksHeadline || 'THE MATCHDAY LOOKS'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {activeLooks.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setIsPaused((v) => !v)}
                  aria-label={isPaused ? 'Resume lookbook rotation' : 'Pause lookbook rotation'}
                  className="min-w-[44px] min-h-[44px] border border-[#E5E7E4] flex items-center justify-center hover:border-[#101211] transition-colors"
                >
                  {isPaused || reducedMotion ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous look"
                  className="min-w-[44px] min-h-[44px] border border-[#E5E7E4] flex items-center justify-center hover:border-[#101211] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next look"
                  className="min-w-[44px] min-h-[44px] border border-[#E5E7E4] flex items-center justify-center hover:border-[#101211] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Lookbook stage */}
        <div
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
            setIsPaused(true);
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            if (Math.abs(dx) > 48 && activeLooks.length > 1) {
              if (dx < 0) goNext();
              else goPrev();
            }
            touchStartX.current = null;
          }}
        >
          {/* Main Featured Look + neighboring desktop thumbnails */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
            <div className="sm:col-span-9 relative bg-[#F7F7F4] border border-[#E5E7E4] aspect-[3/4] sm:aspect-auto sm:min-h-[520px] overflow-hidden">
              <SafeImage
                src={activePhoto}
                alt={currentLook.title}
                className="w-full h-full object-cover object-top"
              />
              {currentLook.modelBackImage && (
                <div className="absolute bottom-3 left-3 flex border border-[#E5E7E4] bg-white">
                  <button
                    type="button"
                    onClick={() => setModelSide('front')}
                    className={`min-h-[38px] px-3 font-label text-[10px] ${
                      modelSide === 'front' ? 'bg-[#101211] text-white' : 'text-[#101211]'
                    }`}
                  >
                    Front
                  </button>
                  <button
                    type="button"
                    onClick={() => setModelSide('back')}
                    className={`min-h-[38px] px-3 font-label text-[10px] ${
                      modelSide === 'back' ? 'bg-[#101211] text-white' : 'text-[#101211]'
                    }`}
                  >
                    Back
                  </button>
                </div>
              )}
            </div>

            {/* Neighboring look previews (desktop/tablet) */}
            <div className="hidden sm:flex sm:col-span-3 flex-col gap-3">
              {activeLooks.map((look, idx) => (
                <button
                  key={look.id}
                  type="button"
                  onClick={() => {
                    setIsPaused(true);
                    setActiveIndex(idx);
                    setModelSide('front');
                  }}
                  className={`flex-1 min-h-[120px] border text-left overflow-hidden relative bg-[#F7F7F4] transition-opacity ${
                    idx === safeIndex
                      ? 'border-[#008F5A] opacity-100'
                      : 'border-[#E5E7E4] opacity-55 hover:opacity-90'
                  }`}
                >
                  <SafeImage
                    src={look.modelFrontImage}
                    alt={look.title}
                    className="w-full h-full object-cover object-top"
                  />
                  <span className="absolute bottom-0 inset-x-0 bg-[#101211]/80 text-white text-[10px] font-label px-2 py-1 truncate">
                    {String(idx + 1).padStart(2, '0')} · {look.title}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Right Outfit Pieces + Shop This Look */}
          <div className="lg:col-span-5 flex flex-col justify-between border border-[#E5E7E4] bg-[#F7F7F4] p-5 md:p-7">
            <div>
              <div className="pb-4 border-b border-[#E5E7E4]">
                <h3 className="font-display-condensed text-2xl md:text-3xl text-[#101211]">
                  {currentLook.title}
                </h3>
                {currentLook.subtitle && (
                  <p className="text-sm text-[#101211]/65 mt-1">{currentLook.subtitle}</p>
                )}
              </div>

              <div className="divide-y divide-[#E5E7E4]">
                {lookProducts.map((p) => {
                  const unitPrice = getEffectivePrice(p.price, p.salePrice);
                  return (
                    <div key={p.id} className="py-4 flex gap-4 items-start">
                      <button
                        type="button"
                        onClick={() => navigate({ view: 'product', slug: p.slug })}
                        className="w-20 h-24 bg-white border border-[#E5E7E4] shrink-0 overflow-hidden"
                      >
                        <SafeImage
                          src={p.images[0]?.url}
                          alt={p.name}
                          blendMultiply
                          className="w-full h-full object-contain"
                        />
                      </button>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => navigate({ view: 'product', slug: p.slug })}
                            className="text-sm font-semibold text-left text-[#101211] hover:text-[#008F5A] truncate"
                          >
                            {p.name}
                          </button>
                          <span className="text-sm font-semibold tabular-nums shrink-0">
                            {formatBDT(unitPrice)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Select size for ${p.name}`}
                            value={selectedSizes[p.id] || ''}
                            onChange={(e) => {
                              setIsPaused(true);
                              setSelectedSizes((prev) => ({ ...prev, [p.id]: e.target.value }));
                            }}
                            className="min-h-[40px] border border-[#E5E7E4] bg-white px-2.5 text-xs font-medium text-[#101211]"
                          >
                            {p.variants.map((v) => (
                              <option key={v.sku} value={v.size} disabled={v.stock <= 0}>
                                {v.size} {v.stock <= 0 ? '(Out)' : ''}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={(e) => handleAddSingle(p, e)}
                            className="min-h-[40px] px-4 border border-[#101211] bg-white text-[#101211] font-nav-wide text-[10px] uppercase hover:bg-[#101211] hover:text-white transition-colors"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-5 border-t border-[#E5E7E4] space-y-3">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-[#101211]/65">
                  {hasBundleDiscount
                    ? `Outfit Bundle (${currentLook.bundleDiscountPercent}% off)`
                    : 'Complete Outfit Total'}
                </span>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-xl font-bold text-[#101211]">{formatBDT(bundleTotal)}</span>
                  {hasBundleDiscount && (
                    <span className="text-xs text-[#101211]/45 line-through">
                      {formatBDT(bundleSubtotal)}
                    </span>
                  )}
                </div>
              </div>
              {hasBundleDiscount && (
                <p className="text-xs text-[#008F5A] font-medium">
                  Save {formatBDT(bundleSavings)} when you shop this look together.
                </p>
              )}
              <button
                type="button"
                onClick={handleShopLook}
                className="w-full min-h-[48px] bg-[#008F5A] text-white font-nav-wide text-xs uppercase hover:bg-[#007549] transition-colors"
              >
                Shop This Look
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
