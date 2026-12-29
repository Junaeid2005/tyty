import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, Lock } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { persistPreparedOrder } from '../lib/firestoreService';
import { useStore } from '../lib/storeContext';
import {
  BD_DISTRICTS,
  formatBDT,
  generateIdempotencyKey,
  isValidBdPhone,
  normalizeBdPhone,
  resolveDeliveryZone,
} from '../lib/utils';

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    cartDiscount,
    settings,
    user,
    clearCart,
    navigate,
    goBack,
  } = useStore();

  const [fullName, setFullName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [instructions, setInstructions] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cartChanges, setCartChanges] = useState<string[]>([]);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const submittedRef = useRef<boolean>(false);

  const selectedZone = useMemo(
    () => resolveDeliveryZone(district, settings.deliveryZones),
    [district, settings.deliveryZones]
  );

  const finalTotal = Math.max(
    0,
    cartSubtotal - cartDiscount + (cart.length > 0 ? selectedZone.charge : 0)
  );

  if (cart.length === 0) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <h1 className="font-display-condensed text-4xl">Your bag is empty</h1>
        <p className="text-sm text-[#101211]/65">Add items to your bag before checking out.</p>
        <button
          type="button"
          onClick={() => navigate({ view: 'shop' })}
          className="min-h-[48px] px-8 bg-[#101211] text-white font-nav-wide text-xs uppercase"
        >
          Browse Shop
        </button>
      </main>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submittedRef.current) return;

    setErrorMsg(null);
    setCartChanges([]);

    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidBdPhone(phone)) {
      setErrorMsg('Please enter a valid Bangladesh phone number (e.g., 017XXXXXXXX).');
      return;
    }
    if (whatsapp.trim() && !isValidBdPhone(whatsapp)) {
      setErrorMsg('Please enter a valid WhatsApp number or leave it blank.');
      return;
    }
    if (city.trim().length < 2) {
      setErrorMsg('Please enter your city or area.');
      return;
    }
    if (address.trim().length < 5) {
      setErrorMsg('Please enter your full delivery address (house, road, flat/landmark).');
      return;
    }

    setSubmitting(true);
    try {
      // Step 1: Authoritative server-side validation, price/stock check, idempotency & Emerex Order ID generation
      const res = await fetch('/api/orders/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: idempotencyKeyRef.current,
          customerName: fullName.trim(),
          phone: normalizeBdPhone(phone),
          whatsapp: whatsapp.trim() ? normalizeBdPhone(whatsapp) : '',
          district,
          city: city.trim(),
          address: address.trim(),
          items: cart,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && Array.isArray(data.changes)) {
          setCartChanges(data.changes);
        }
        setErrorMsg(data.error || 'Could not validate your order. Please review your details.');
        setSubmitting(false);
        return;
      }

      const receipt = data.receipt;

      // Step 2: Persist order + PII-free tracking record atomically in Firestore
      await persistPreparedOrder({
        id: receipt.id,
        emerexOrderId: receipt.emerexOrderId,
        lookupHash: receipt.lookupHash,
        idempotencyKey: idempotencyKeyRef.current,
        customerUid: user?.uid || '',
        customerName: fullName.trim(),
        phone: normalizeBdPhone(phone),
        whatsapp: whatsapp.trim() ? normalizeBdPhone(whatsapp) : '',
        district,
        city: city.trim(),
        address: address.trim(),
        postalCode: postalCode.trim(),
        instructions: instructions.trim(),
        items: receipt.items,
        subtotal: receipt.subtotal,
        discount: receipt.discount,
        deliveryZoneName: receipt.deliveryZoneName,
        deliveryCharge: receipt.deliveryCharge,
        total: receipt.total,
      });

      // Step 3: Clear cart ONLY after backend/Firestore confirmed save
      submittedRef.current = true;
      clearCart();
      navigate(
        {
          view: 'order-success',
          orderId: receipt.emerexOrderId,
          phone: normalizeBdPhone(phone),
        },
        { replace: true }
      );
    } catch (err) {
      console.error('Checkout failed:', err);
      setErrorMsg('Unable to complete order right now. Your bag is safe — please try again.');
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 md:px-8 py-8 md:py-12">
      <button
        type="button"
        onClick={goBack}
        className="min-h-[44px] flex items-center gap-2 font-nav-wide text-[11px] uppercase text-[#101211] hover:text-[#008F5A] mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Bag</span>
      </button>

      <div className="border-b border-[#E5E7E4] pb-5 mb-8">
        <p className="font-label text-[10px] text-[#008F5A] mb-2">
          NO ACCOUNT REQUIRED · CASH ON DELIVERY
        </p>
        <h1 className="font-display-condensed text-4xl md:text-6xl uppercase">Guest Checkout</h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6 bg-white border border-[#E5E7E4] p-5 md:p-8">
          <h2 className="font-display-condensed text-2xl uppercase">Delivery Details</h2>

          {errorMsg && (
            <div
              role="alert"
              className="border border-[#B91C1C]/40 bg-[#FEF2F2] p-4 text-sm text-[#991B1B] space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="font-medium">{errorMsg}</p>
              </div>
              {cartChanges.length > 0 && (
                <ul className="list-disc pl-6 text-xs space-y-1">
                  {cartChanges.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="font-label text-[10px] text-[#101211]/70">Full Name *</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Tanvir Ahmed"
                className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm bg-[#F7F7F4]/40 focus:border-[#101211] outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-label text-[10px] text-[#101211]/70">Phone Number *</span>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm bg-[#F7F7F4]/40 focus:border-[#101211] outline-none tabular-nums"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-label text-[10px] text-[#101211]/70">
                WhatsApp Number (optional)
              </span>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="If different from phone"
                className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm bg-[#F7F7F4]/40 focus:border-[#101211] outline-none tabular-nums"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-label text-[10px] text-[#101211]/70">District *</span>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm bg-white focus:border-[#101211] outline-none"
              >
                {BD_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="font-label text-[10px] text-[#101211]/70">City / Area *</span>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Banani, Dhanmondi, Mirpur"
                className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm bg-[#F7F7F4]/40 focus:border-[#101211] outline-none"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="font-label text-[10px] text-[#101211]/70">
                Full Delivery Address *
              </span>
              <textarea
                required
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House, Road, Block, Apartment / Floor, Landmark"
                className="w-full border border-[#E5E7E4] p-3 text-sm bg-[#F7F7F4]/40 focus:border-[#101211] outline-none resize-y"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-label text-[10px] text-[#101211]/70">
                Postal Code (optional)
              </span>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="e.g., 1213"
                className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm bg-[#F7F7F4]/40 focus:border-[#101211] outline-none tabular-nums"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-label text-[10px] text-[#101211]/70">
                Delivery Instructions (optional)
              </span>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g., Call before arriving"
                className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm bg-[#F7F7F4]/40 focus:border-[#101211] outline-none"
              />
            </label>
          </div>

          <div className="border-t border-[#E5E7E4] pt-6 space-y-3">
            <h2 className="font-display-condensed text-2xl uppercase">Payment Method</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border-2 border-[#008F5A] bg-[#F7F7F4] p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#101211]">Cash on Delivery</span>
                  <span className="font-label text-[9px] text-[#008F5A]">Active</span>
                </div>
                <p className="text-xs text-[#101211]/65">
                  Pay in cash when your parcel arrives.
                </p>
              </div>

              <div className="border border-[#E5E7E4] bg-[#F7F7F4]/60 p-4 space-y-1 opacity-60 cursor-not-allowed">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#101211]">Pay Online</span>
                  <span className="font-label text-[9px] text-[#101211]/60">Coming Soon</span>
                </div>
                <p className="text-xs text-[#101211]/55">
                  bKash, Nagad, and cards launching soon.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-[#E5E7E4] p-5 md:p-7 space-y-5 lg:sticky lg:top-20">
          <h2 className="font-display-condensed text-2xl uppercase">Order Summary</h2>

          <div className="divide-y divide-[#E5E7E4] max-h-[300px] overflow-y-auto pr-1">
            {cart.map((item) => (
              <div
                key={`${item.sku}-${item.lookId || 'single'}`}
                className="py-3 flex items-center gap-3"
              >
                <div className="w-14 h-16 bg-[#F7F7F4] border border-[#E5E7E4] shrink-0 p-1">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.name}
                    blendMultiply
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{item.name}</p>
                  <p className="text-xs text-[#101211]/60">
                    {item.size} · {item.color} · Qty {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums shrink-0">
                  {formatBDT(item.unitPrice * item.quantity)}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 text-sm border-y border-[#E5E7E4] py-4">
            <div className="flex justify-between">
              <span className="text-[#101211]/65">Subtotal</span>
              <span className="tabular-nums font-medium">{formatBDT(cartSubtotal)}</span>
            </div>
            {cartDiscount > 0 && (
              <div className="flex justify-between text-[#008F5A]">
                <span>Bundle Discount</span>
                <span className="tabular-nums font-medium">-{formatBDT(cartDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#101211]/65">
                Delivery ({selectedZone.name})
              </span>
              <span className="tabular-nums font-medium">{formatBDT(selectedZone.charge)}</span>
            </div>
            <p className="text-[11px] text-[#101211]/50">
              Estimated delivery: {selectedZone.estimatedDays}
            </p>
          </div>

          <div className="flex justify-between items-baseline">
            <span className="font-label text-[11px]">Total Payable (COD)</span>
            <span className="text-2xl font-bold tabular-nums">{formatBDT(finalTotal)}</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[52px] bg-[#008F5A] text-white font-nav-wide text-xs uppercase hover:bg-[#007549] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Confirming Order...</span>
              </>
            ) : (
              <span>Place Order · {formatBDT(finalTotal)}</span>
            )}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#101211]/55">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Prices & delivery fees verified securely before saving.</span>
          </p>
        </aside>
      </form>
    </main>
  );
};
