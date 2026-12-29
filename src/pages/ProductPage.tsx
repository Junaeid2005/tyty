import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Minus, Plus, Share2, ZoomIn, ZoomOut } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../lib/storeContext';
import { formatBDT, getEffectivePrice } from '../lib/utils';

export const ProductPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { products, settings, addToCart, navigate, goBack, showToast } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug),
    [products, slug]
  );

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setActiveImageIdx(0);
    setZoomed(false);
    setQty(1);
    if (product) {
      const firstAvail = product.variants.find((v) => v.stock > 0) || product.variants[0];
      setSelectedColor(firstAvail?.color || '');
      setSelectedSize(firstAvail?.size || '');
    }
  }, [product?.id]);

  // Inject product structured data (SEO)
  useEffect(() => {
    if (!product) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'emerex-product-ldjson';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      category: product.categoryName,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'BDT',
        price: getEffectivePrice(product.price, product.salePrice),
        availability: product.variants.some((v) => v.stock > 0)
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      },
    });
    const old = document.getElementById('emerex-product-ldjson');
    if (old) old.remove();
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [product]);

  if (!product) {
    return (
      <main className="max-w-[1440px] mx-auto px-4 md:px-8 py-20 text-center space-y-4">
        <h1 className="font-display-condensed text-4xl">Product not found</h1>
        <p className="text-sm text-[#101211]/65">This item may have been archived or moved.</p>
        <button
          type="button"
          onClick={() => navigate({ view: 'shop' })}
          className="min-h-[44px] px-6 bg-[#101211] text-white font-nav-wide text-xs uppercase"
        >
          Browse Shop
        </button>
      </main>
    );
  }

  const effective = getEffectivePrice(product.price, product.salePrice);
  const hasSale =
    typeof product.salePrice === 'number' && product.salePrice > 0 && product.salePrice < product.price;

  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.color, v.colorHex])).entries()
  ).map(([color, hex]) => ({ color, hex }));

  const sizesForColor = product.variants.filter((v) => !selectedColor || v.color === selectedColor);
  const selectedVariant = product.variants.find(
    (v) => v.size === selectedSize && (!selectedColor || v.color === selectedColor)
  );

  const canBuy = Boolean(selectedVariant && selectedVariant.stock > 0);
  const maxQty = selectedVariant ? Math.max(1, Math.min(20, selectedVariant.stock)) : 1;

  const handlePurchase = (buyNow: boolean, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!selectedColor && uniqueColors.length > 0) {
      showToast('Please select a color');
      return;
    }
    if (!selectedSize || !selectedVariant) {
      showToast('Please select a size');
      return;
    }
    if (selectedVariant.stock <= 0) {
      showToast('Selected size is currently out of stock');
      return;
    }
    addToCart(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        imageUrl: product.images[0]?.url || '',
        size: selectedVariant.size,
        color: selectedVariant.color,
        colorHex: selectedVariant.colorHex,
        sku: selectedVariant.sku,
        unitPrice: effective,
        quantity: Math.min(qty, selectedVariant.stock),
      },
      e.currentTarget
    );
    if (buyNow) navigate({ view: 'checkout' });
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Product link copied');
    } catch {
      showToast('Copy the URL from your browser address bar');
    }
  };

  const activeImage = product.images[activeImageIdx] || product.images[0];

  return (
    <main className="max-w-[1440px] mx-auto px-4 md:px-8 py-6 md:py-10 pb-28 md:pb-16">
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={goBack}
          className="min-h-[44px] flex items-center gap-2 font-nav-wide text-[11px] uppercase text-[#101211] hover:text-[#008F5A]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="min-h-[44px] px-3 flex items-center gap-2 text-xs text-[#101211]/70 hover:text-[#008F5A]"
        >
          <Share2 className="w-4 h-4" />
          <span>Share</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Swipeable gallery & zoom */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative bg-white border border-[#E5E7E4] aspect-[3/4] max-h-[680px] w-full overflow-hidden flex items-center justify-center p-4 md:p-8">
            <SafeImage
              src={activeImage?.url}
              alt={activeImage?.alt || product.name}
              loading="eager"
              blendMultiply
              className={`w-full h-full object-contain transition-transform duration-300 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
              }`}
            />
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-label={zoomed ? 'Zoom out image' : 'Zoom in image'}
              className="absolute bottom-3 right-3 min-w-[44px] min-h-[44px] bg-[#F7F7F4] border border-[#E5E7E4] flex items-center justify-center hover:border-[#101211]"
            >
              {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            </button>
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {product.images.map((img, i) => (
                <button
                  key={`${img.url}-${i}`}
                  type="button"
                  onClick={() => {
                    setActiveImageIdx(i);
                    setZoomed(false);
                  }}
                  className={`w-20 h-24 shrink-0 border bg-white p-1 ${
                    i === activeImageIdx ? 'border-[#008F5A]' : 'border-[#E5E7E4]'
                  }`}
                >
                  <SafeImage
                    src={img.url}
                    alt={img.alt || `${product.name} view ${i + 1}`}
                    blendMultiply
                    className="w-full h-full object-contain"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-6">
          <div className="space-y-3 border-b border-[#E5E7E4] pb-5">
            <div className="flex items-center gap-2 font-label text-[10px] text-[#101211]/55">
              <span>{product.categoryName}</span>
              {product.collectionName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.collectionName}</span>
                </>
              )}
            </div>
            <h1 className="font-display-condensed text-4xl md:text-5xl text-[#101211]">
              {product.name}
            </h1>
            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-bold text-[#101211]">{formatBDT(effective)}</span>
              {hasSale && (
                <>
                  <span className="text-base text-[#101211]/45 line-through">
                    {formatBDT(product.price)}
                  </span>
                  <span className="font-label text-[10px] text-[#008F5A]">
                    Save {formatBDT(product.price - effective)}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Color selection */}
          {uniqueColors.length > 0 && (
            <div className="space-y-2.5">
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
                      const first = product.variants.find((v) => v.color === c.color && v.stock > 0);
                      setSelectedSize(first?.size || '');
                    }}
                    className={`min-h-[44px] px-3.5 border flex items-center gap-2 text-xs font-medium ${
                      selectedColor === c.color
                        ? 'border-[#101211] bg-[#101211] text-white'
                        : 'border-[#E5E7E4] bg-white text-[#101211]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 border border-black/20"
                      style={{ backgroundColor: c.hex }}
                      aria-hidden="true"
                    />
                    <span>{c.color}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-label text-[10px] text-[#101211]/60">Select Size</span>
              {selectedVariant && (
                <span
                  className={`text-xs font-medium tabular-nums ${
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
                      ? `Low stock (${selectedVariant.stock} left)`
                      : `${selectedVariant.stock} in stock`}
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
                    onClick={() => {
                      setSelectedSize(v.size);
                      setQty(1);
                    }}
                    className={`min-w-[54px] min-h-[44px] px-3 border text-xs font-semibold tabular-nums ${
                      isOut
                        ? 'border-[#E5E7E4] text-[#101211]/30 line-through bg-[#F7F7F4] cursor-not-allowed'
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
            {!canBuy && (
              <p className="text-xs text-[#B91C1C]">
                {selectedVariant
                  ? `Size ${selectedVariant.size} is currently sold out. Please choose another size.`
                  : 'Select an available size and color to purchase.'}
              </p>
            )}
          </div>

          {/* Quantity */}
          <div className="flex items-center gap-4">
            <span className="font-label text-[10px] text-[#101211]/60">Quantity</span>
            <div className="flex items-center border border-[#E5E7E4] bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#F7F7F4]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold tabular-nums">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#F7F7F4]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Desktop Buy Buttons */}
          <div className="hidden md:grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={!canBuy}
              onClick={(e) => handlePurchase(false, e)}
              className="min-h-[50px] bg-[#101211] text-white font-nav-wide text-xs uppercase hover:bg-[#008F5A] disabled:bg-[#E5E7E4] disabled:text-[#101211]/40 transition-colors"
            >
              Add to Cart
            </button>
            <button
              type="button"
              disabled={!canBuy}
              onClick={(e) => handlePurchase(true, e)}
              className="min-h-[50px] bg-[#008F5A] text-white font-nav-wide text-xs uppercase hover:bg-[#007549] disabled:bg-[#E5E7E4] disabled:text-[#101211]/40 transition-colors"
            >
              Buy Now
            </button>
          </div>

          {/* Details sections */}
          <div className="space-y-4 border-t border-[#E5E7E4] pt-6 text-sm text-[#101211]/75 leading-relaxed">
            <p>{product.description}</p>
            <div className="space-y-2 border-t border-[#E5E7E4] pt-4">
              <p>
                <span className="font-semibold text-[#101211]">Material:</span> {product.material}
              </p>
              <p>
                <span className="font-semibold text-[#101211]">Fit:</span> {product.fit}
              </p>
            </div>
            <div className="border-t border-[#E5E7E4] pt-4 space-y-1.5">
              <h2 className="font-label text-[10px] text-[#101211]">Size Guide</h2>
              <p className="text-xs leading-relaxed">{product.sizeGuide}</p>
            </div>
            <div className="border-t border-[#E5E7E4] pt-4 space-y-1.5">
              <h2 className="font-label text-[10px] text-[#101211]">Delivery & Returns</h2>
              <p className="text-xs leading-relaxed">{settings.deliveryPolicy}</p>
              <p className="text-xs leading-relaxed">{settings.returnPolicy}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Purchase Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E5E7E4] p-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={!canBuy}
          onClick={(e) => handlePurchase(false, e)}
          className="min-h-[48px] bg-[#101211] text-white font-nav-wide text-[11px] uppercase disabled:bg-[#E5E7E4] disabled:text-[#101211]/40"
        >
          Add · {formatBDT(effective * qty)}
        </button>
        <button
          type="button"
          disabled={!canBuy}
          onClick={(e) => handlePurchase(true, e)}
          className="min-h-[48px] bg-[#008F5A] text-white font-nav-wide text-[11px] uppercase disabled:bg-[#E5E7E4] disabled:text-[#101211]/40"
        >
          Buy Now
        </button>
      </div>
    </main>
  );
};
