import React, { useState } from 'react';
import { AlertCircle, Check, Copy, ExternalLink, Loader2 } from 'lucide-react';
import { fetchTrackingByHashDirect } from '../lib/firestoreService';
import { useStore } from '../lib/storeContext';
import { ORDER_TIMELINE_STEPS, OrderTrackingRecord } from '../lib/types';
import {
  computeTrackingHash,
  formatBDT,
  formatDateTime,
  isValidBdPhone,
  normalizeBdPhone,
} from '../lib/utils';

export const TrackOrderPage: React.FC<{ initialOrderId?: string }> = ({ initialOrderId }) => {
  const { settings, showToast } = useStore();
  const [orderId, setOrderId] = useState(initialOrderId || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<OrderTrackingRecord | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);

    const cleanId = orderId.trim().toUpperCase();
    const cleanPhone = normalizeBdPhone(phone);

    if (!/^EMX-[0-9]{8}-[A-Z0-9]{4,8}$/.test(cleanId)) {
      setErrorMsg('Please enter a valid Emerex Order ID (e.g., EMX-20261229-8F4K).');
      return;
    }
    if (!isValidBdPhone(cleanPhone)) {
      setErrorMsg('Please enter the Bangladesh mobile number used when placing the order.');
      return;
    }

    setLoading(true);
    try {
      // Rate-limited backend verification first
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: cleanId, phone: cleanPhone }),
      });
      const data = await res.json();

      if (res.ok && data?.tracking) {
        setResult(data.tracking);
        setLoading(false);
        return;
      }

      if (res.status === 429) {
        setErrorMsg(data.error || 'Too many attempts. Please wait a few minutes.');
        setLoading(false);
        return;
      }

      // Direct hash-gated Firestore fallback (never lists; exact SHA-256 get only)
      const hash = await computeTrackingHash(cleanId, cleanPhone);
      const direct = await fetchTrackingByHashDirect(hash);
      if (direct) {
        setResult(direct);
      } else {
        setErrorMsg(
          data.error ||
            'No order matched that Order ID and phone number. Please check both details.'
        );
      }
    } catch {
      try {
        const hash = await computeTrackingHash(cleanId, cleanPhone);
        const direct = await fetchTrackingByHashDirect(hash);
        if (direct) {
          setResult(direct);
        } else {
          setErrorMsg('No matching order found. Please check your Order ID and phone number.');
        }
      } catch {
        setErrorMsg('Could not reach tracking service. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const currentStepIdx = result ? ORDER_TIMELINE_STEPS.indexOf(result.status) : -1;
  const isCancelled = result?.status === 'Cancelled';

  const copySteadfast = async () => {
    if (!result?.steadfastTrackingId) return;
    try {
      await navigator.clipboard.writeText(result.steadfastTrackingId);
      setCopiedId(true);
      showToast('Steadfast tracking ID copied');
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      showToast('Copy the tracking ID manually');
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 md:px-8 py-8 md:py-14 space-y-8">
      <div className="border-b border-[#E5E7E4] pb-5">
        <p className="font-label text-[10px] text-[#008F5A] mb-2">
          SECURE VERIFICATION · NO ACCOUNT NEEDED
        </p>
        <h1 className="font-display-condensed text-4xl md:text-6xl uppercase">Track Order</h1>
        <p className="text-sm text-[#101211]/65 mt-2">
          Enter your Emerex Order ID and the phone number used at checkout to check live fulfillment status.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white border border-[#E5E7E4] p-5 md:p-7 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="font-label text-[10px] text-[#101211]/70">Emerex Order ID *</span>
            <input
              type="text"
              required
              value={orderId}
              onChange={(e) => setOrderId(e.target.value.toUpperCase())}
              placeholder="EMX-20261229-8F4K"
              className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm font-mono uppercase bg-[#F7F7F4]/40 focus:border-[#101211] outline-none"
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
              className="w-full min-h-[46px] border border-[#E5E7E4] px-3 text-sm tabular-nums bg-[#F7F7F4]/40 focus:border-[#101211] outline-none"
            />
          </label>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 border border-[#B91C1C]/40 bg-[#FEF2F2] p-3 text-sm text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full sm:w-auto min-h-[48px] px-8 bg-[#101211] text-white font-nav-wide text-xs uppercase hover:bg-[#008F5A] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <span>Verify & Track</span>
          )}
        </button>
      </form>

      {result && (
        <section
          aria-label="Order tracking status"
          className="bg-white border border-[#E5E7E4] p-5 md:p-8 space-y-7"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E7E4] pb-5">
            <div>
              <p className="font-label text-[10px] text-[#101211]/55">Emerex Order ID</p>
              <p className="font-mono text-xl font-bold tabular-nums">{result.emerexOrderId}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="font-label text-[10px] text-[#101211]/55">Current Status</p>
              <p
                className={`text-base font-bold uppercase tracking-wide ${
                  isCancelled ? 'text-[#B91C1C]' : 'text-[#008F5A]'
                }`}
              >
                {result.status}
              </p>
            </div>
          </div>

          {/* 6-step Fulfillment Timeline */}
          {isCancelled ? (
            <div className="border border-[#B91C1C]/40 bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
              This order has been marked as <strong>Cancelled</strong>. Please reach out to Emerex support via WhatsApp if you have questions.
            </div>
          ) : (
            <ol className="space-y-3" aria-label="Order fulfillment timeline">
              {ORDER_TIMELINE_STEPS.map((step, idx) => {
                const completed = idx <= currentStepIdx;
                const isCurrent = idx === currentStepIdx;
                return (
                  <li key={step} className="flex items-center gap-3.5">
                    <span
                      className={`w-7 h-7 shrink-0 flex items-center justify-center text-xs font-bold tabular-nums border ${
                        completed
                          ? 'bg-[#008F5A] border-[#008F5A] text-white'
                          : 'bg-[#F7F7F4] border-[#E5E7E4] text-[#101211]/40'
                      }`}
                    >
                      {completed ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </span>
                    <span
                      className={`text-sm ${
                        isCurrent
                          ? 'font-bold text-[#101211]'
                          : completed
                            ? 'font-medium text-[#101211]/85'
                            : 'text-[#101211]/40'
                      }`}
                    >
                      {step}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {/* Steadfast Courier Section */}
          {result.steadfastTrackingId && (
            <div className="border border-[#008F5A]/40 bg-[#F7F7F4] p-5 space-y-3">
              <p className="font-label text-[10px] text-[#008F5A]">Steadfast Courier Handover</p>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#101211]/60">Courier Tracking ID</p>
                  <p className="font-mono text-lg font-bold tabular-nums">
                    {result.steadfastTrackingId}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={copySteadfast}
                    className="min-h-[42px] px-4 border border-[#101211] bg-white text-xs font-nav-wide uppercase flex items-center gap-1.5"
                  >
                    {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
                  </button>
                  <a
                    href={settings.steadfastTrackingUrl || 'https://steadfast.com.bd/track'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 bg-[#008F5A] text-white text-xs font-nav-wide uppercase flex items-center gap-1.5 hover:bg-[#007549]"
                  >
                    <span>Track with Steadfast</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
              <p className="text-[11px] text-[#101211]/55">
                Courier status is updated manually after parcel submission to Steadfast. Use the button above to check live courier progress on Steadfast&apos;s official page.
              </p>
            </div>
          )}

          {/* Sanitized Item Summary (NO PII displayed) */}
          <div className="border-t border-[#E5E7E4] pt-5 space-y-3">
            <h2 className="font-label text-[10px] text-[#101211]/60">Ordered Items</h2>
            <div className="divide-y divide-[#E5E7E4]">
              {result.items.map((item, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between text-sm gap-4">
                  <span className="text-[#101211]">
                    {item.name}{' '}
                    <span className="text-[#101211]/55">
                      ({item.size}, {item.color}) × {item.quantity}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums shrink-0">
                    {formatBDT(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E5E7E4] text-sm font-bold tabular-nums">
              <span>Total (Cash on Delivery)</span>
              <span>{formatBDT(result.total)}</span>
            </div>
          </div>

          {/* Timestamped Status History */}
          {Array.isArray(result.statusHistory) && result.statusHistory.length > 0 && (
            <div className="border-t border-[#E5E7E4] pt-5 space-y-2.5">
              <h2 className="font-label text-[10px] text-[#101211]/60">Status History</h2>
              <ul className="space-y-2 text-xs">
                {[...result.statusHistory].reverse().map((entry, idx) => (
                  <li key={idx} className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[#E5E7E4]/60 pb-2">
                    <span className="text-[#101211]">
                      <strong>{entry.status}</strong>
                      {entry.note ? ` — ${entry.note}` : ''}
                    </span>
                    <span className="text-[#101211]/50 tabular-nums shrink-0">
                      {formatDateTime(entry.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </main>
  );
};
