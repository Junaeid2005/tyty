import React from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../lib/storeContext';
import { formatBDT } from '../lib/utils';

export const CartPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    cartDiscount,
    settings,
    updateCartQty,
    removeFromCart,
    navigate,
  } = useStore();

  const estimatedDelivery = settings.deliveryZones[0]?.charge ?? 70;
  const total = Math.max(0, cartSubtotal - cartDiscount + (cart.length > 0 ? estimatedDelivery : 0));

  return (
    <main className="max-w-[1200px] mx-auto px-4 md:px-8 py-8 md:py-12">
      <div className="border-b border-[#E5E7E4] pb-5 mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="font-label text-[10px] text-[#008F5A] mb-2">EMEREX / BAG</p>
          <h1 className="font-display-condensed text-4xl md:text-6xl uppercase">Your Bag</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate({ view: 'shop' })}
          className="min-h-[44px] font-nav-wide text-[11px] uppercase border-b border-[#101211] hover:text-[#008F5A] hover:border-[#008F5A]"
        >
          Continue Shopping
        </button>
      </div>

      {cart.length === 0 ? (
        <div className="bg-white border border-[#E5E7E4] p-12 text-center space-y-5">
          <h2 className="font-display-condensed text-3xl">Your bag is empty</h2>
          <p className="text-sm text-[#101211]/65 max-w-sm mx-auto">
            Explore The Jersey Rail or browse the catalog to add matchday essentials.
          </p>
          <button
            type="button"
            onClick={() => navigate({ view: 'shop' })}
            className="min-h-[48px] px-8 bg-[#008F5A] text-white font-nav-wide text-xs uppercase hover:bg-[#007549]"
          >
            Shop Collection
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white border border-[#E5E7E4] divide-y divide-[#E5E7E4]">
            {cart.map((item) => (
              <div
                key={`${item.sku}-${item.lookId || 'single'}`}
                className="p-4 md:p-5 flex gap-4 items-start"
              >
                <button
                  type="button"
                  onClick={() => navigate({ view: 'product', slug: item.slug })}
                  className="w-20 h-24 md:w-24 md:h-28 bg-[#F7F7F4] border border-[#E5E7E4] shrink-0 overflow-hidden p-1.5"
                >
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.name}
                    blendMultiply
                    className="w-full h-full object-contain"
                  />
                </button>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate({ view: 'product', slug: item.slug })}
                        className="text-sm md:text-base font-semibold text-left hover:text-[#008F5A] truncate block"
                      >
                        {item.name}
                      </button>
                      <p className="text-xs text-[#101211]/60 mt-0.5">
                        Size {item.size} · {item.color}
                        {item.lookDiscountPercent ? ` · Look bundle -${item.lookDiscountPercent}%` : ''}
                      </p>
                    </div>
                    <p className="text-sm md:text-base font-bold tabular-nums shrink-0">
                      {formatBDT(item.unitPrice * item.quantity)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center border border-[#E5E7E4]">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateCartQty(item.sku, item.lookId, item.quantity - 1)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-[#F7F7F4]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateCartQty(item.sku, item.lookId, item.quantity + 1)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-[#F7F7F4]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.sku, item.lookId)}
                      aria-label={`Remove ${item.name}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#101211]/55 hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 bg-white border border-[#E5E7E4] p-6 space-y-5">
            <h2 className="font-display-condensed text-2xl uppercase">Order Summary</h2>
            <div className="space-y-2.5 text-sm border-y border-[#E5E7E4] py-4">
              <div className="flex justify-between">
                <span className="text-[#101211]/65">Subtotal</span>
                <span className="font-medium tabular-nums">{formatBDT(cartSubtotal)}</span>
              </div>
              {cartDiscount > 0 && (
                <div className="flex justify-between text-[#008F5A]">
                  <span>Look Bundle Discount</span>
                  <span className="font-medium tabular-nums">-{formatBDT(cartDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#101211]/65">Delivery (from Inside Dhaka)</span>
                <span className="font-medium tabular-nums">{formatBDT(estimatedDelivery)}</span>
              </div>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="font-label text-[11px]">Estimated Total</span>
              <span className="text-2xl font-bold tabular-nums">{formatBDT(total)}</span>
            </div>
            <p className="text-xs text-[#101211]/55">
              Exact delivery fee is calculated by district during guest checkout. Prices and stock are rechecked before order confirmation.
            </p>
            <button
              type="button"
              onClick={() => navigate({ view: 'checkout' })}
              className="w-full min-h-[50px] bg-[#008F5A] text-white font-nav-wide text-xs uppercase hover:bg-[#007549] transition-colors"
            >
              Proceed to Checkout
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'shop' })}
              className="w-full min-h-[44px] border border-[#101211] text-[#101211] font-nav-wide text-[11px] uppercase hover:bg-[#101211] hover:text-white transition-colors"
            >
              Continue Shopping
            </button>
          </aside>
        </div>
      )}
    </main>
  );
};
