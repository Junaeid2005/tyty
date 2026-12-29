import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useStore } from '../lib/storeContext';

export const OrderSuccessPage: React.FC<{ orderId: string }> = ({ orderId }) => {
  const { navigate, showToast } = useStore();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopied(true);
      showToast('Order ID copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Please copy the order ID manually');
    }
  };

  return (
    <main className="max-w-xl mx-auto px-4 py-14 md:py-20">
      <div className="bg-white border border-[#E5E7E4] p-7 md:p-10 space-y-6 text-center">
        <div className="w-12 h-12 bg-[#008F5A] text-white flex items-center justify-center mx-auto">
          <Check className="w-6 h-6 stroke-[2.5]" />
        </div>

        <div className="space-y-2">
          <p className="font-label text-[10px] text-[#008F5A]">Order Received</p>
          <h1 className="font-display-condensed text-4xl md:text-5xl uppercase">
            Thank You for Your Order
          </h1>
          <p className="text-sm text-[#101211]/65 leading-relaxed">
            Your Cash on Delivery order has been saved. Our team will review and confirm it via WhatsApp shortly.
          </p>
        </div>

        <div className="border border-[#E5E7E4] bg-[#F7F7F4] p-5 space-y-2">
          <p className="font-label text-[10px] text-[#101211]/55">Your Emerex Order ID</p>
          <p className="font-mono text-xl md:text-2xl font-bold tracking-wider tabular-nums text-[#101211]">
            {orderId || 'EMX-PENDING'}
          </p>
          {orderId && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 border border-[#101211] bg-white text-xs font-nav-wide uppercase hover:bg-[#101211] hover:text-white transition-colors mt-2"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Order ID'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate({ view: 'track', orderId })}
            className="min-h-[48px] bg-[#008F5A] text-white font-nav-wide text-xs uppercase hover:bg-[#007549]"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => navigate({ view: 'shop' })}
            className="min-h-[48px] border border-[#101211] text-[#101211] font-nav-wide text-xs uppercase hover:bg-[#101211] hover:text-white"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </main>
  );
};
