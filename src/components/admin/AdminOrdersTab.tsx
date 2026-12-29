import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Printer, Search, X } from 'lucide-react';
import { updateOrderAdmin } from '../../lib/firestoreService';
import { useStore } from '../../lib/storeContext';
import { ORDER_TIMELINE_STEPS, OrderRecord, OrderStatus, PaymentStatus } from '../../lib/types';
import {
  buildWhatsappConfirmationUrl,
  buildWhatsappCourierUrl,
  formatBDT,
  formatDateTime,
} from '../../lib/utils';

const ALL_STATUSES: OrderStatus[] = [...ORDER_TIMELINE_STEPS, 'Cancelled'];

interface Props {
  orders: OrderRecord[];
  onRefresh: () => Promise<void>;
}

export const AdminOrdersTab: React.FC<Props> = ({ orders, onRefresh }) => {
  const { settings, showToast } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  // Edit drawer state
  const [editStatus, setEditStatus] = useState<OrderStatus>('Order Received');
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('Pending');
  const [editSteadfastId, setEditSteadfastId] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const openOrder = (ord: OrderRecord) => {
    setSelectedOrder(ord);
    setEditStatus(ord.status);
    setEditPaymentStatus(ord.paymentStatus);
    setEditSteadfastId(ord.steadfastTrackingId || '');
    setEditNotes(ord.internalNotes || '');
  };

  const filtered = useMemo(() => {
    return orders.filter((ord) => {
      if (statusFilter !== 'ALL' && ord.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          ord.emerexOrderId.toLowerCase().includes(q) ||
          ord.customerName.toLowerCase().includes(q) ||
          ord.phone.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (dateFilter) {
        try {
          const d =
            ord.createdAt && typeof ord.createdAt.toDate === 'function'
              ? ord.createdAt.toDate()
              : new Date(ord.createdAt);
          if (!Number.isNaN(d.getTime())) {
            const isoDay = d.toISOString().slice(0, 10);
            if (isoDay !== dateFilter) return false;
          }
        } catch {
          return false;
        }
      }
      return true;
    });
  }, [orders, statusFilter, search, dateFilter]);

  const handleSave = async (overrideStatus?: OrderStatus) => {
    if (!selectedOrder) return;
    setSaving(true);
    try {
      const targetStatus = overrideStatus || editStatus;
      await updateOrderAdmin(selectedOrder, {
        status: targetStatus,
        paymentStatus: editPaymentStatus,
        steadfastTrackingId: editSteadfastId.trim(),
        internalNotes: editNotes.trim(),
      });
      await onRefresh();
      setSelectedOrder({
        ...selectedOrder,
        status: targetStatus,
        paymentStatus: editPaymentStatus,
        steadfastTrackingId: editSteadfastId.trim(),
        internalNotes: editNotes.trim(),
      });
      setEditStatus(targetStatus);
      showToast('Order updated & synced to customer tracking');
    } catch {
      showToast('Failed to update order');
    } finally {
      setSaving(false);
    }
  };

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(label);
      showToast(`${label} copied`);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast('Copy manually');
    }
  };

  return (
    <div className="space-y-5">
      {/* Filters bar */}
      <div className="bg-white border border-[#E5E7E4] p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#101211]/45 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, customer name, or phone..."
            className="w-full min-h-[42px] border border-[#E5E7E4] pl-9 pr-3 text-sm outline-none focus:border-[#101211]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm bg-white"
        >
          <option value="ALL">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm bg-white"
          aria-label="Filter by date"
        />
        {(statusFilter !== 'ALL' || dateFilter || search) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('ALL');
              setDateFilter('');
            }}
            className="min-h-[42px] px-4 border border-[#E5E7E4] text-xs font-medium hover:border-[#101211]"
          >
            Reset
          </button>
        )}
      </div>

      {/* Orders table */}
      <div className="bg-white border border-[#E5E7E4] overflow-x-auto">
        <table className="w-full text-sm text-left min-w-[760px]">
          <thead className="border-b border-[#E5E7E4] bg-[#F7F7F4] text-[10px] font-label text-[#101211]/60">
            <tr>
              <th className="py-3 px-4">Order ID</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">District</th>
              <th className="py-3 px-4">Total</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Steadfast ID</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7E4]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#101211]/55">
                  No orders matched your filters.
                </td>
              </tr>
            ) : (
              filtered.map((ord) => (
                <tr key={ord.id} className="hover:bg-[#F7F7F4]/60">
                  <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">
                    {ord.emerexOrderId}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium">{ord.customerName}</p>
                    <p className="text-xs text-[#101211]/55 tabular-nums">{ord.phone}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#101211]/75">{ord.district}</td>
                  <td className="py-3 px-4 font-semibold tabular-nums">{formatBDT(ord.total)}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs font-semibold ${
                        ord.status === 'Cancelled'
                          ? 'text-[#B91C1C]'
                          : ord.status === 'Delivered'
                            ? 'text-[#008F5A]'
                            : 'text-[#101211]'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#101211]/70">
                    {ord.steadfastTrackingId || '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(ord)}
                      className="min-h-[36px] px-3 border border-[#101211] text-[11px] font-nav-wide uppercase hover:bg-[#101211] hover:text-white transition-colors"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Management Drawer / Printable Invoice */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-[#101211]/50 flex justify-end"
          onClick={() => setSelectedOrder(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Manage order ${selectedOrder.emerexOrderId}`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white h-full overflow-y-auto flex flex-col border-l border-[#E5E7E4]"
          >
            <div className="no-print h-14 px-5 border-b border-[#E5E7E4] bg-[#F7F7F4] flex items-center justify-between sticky top-0 z-10">
              <div>
                <p className="font-mono text-sm font-bold">{selectedOrder.emerexOrderId}</p>
                <p className="text-[11px] text-[#101211]/55">
                  {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[38px] px-3 border border-[#101211] bg-white text-[11px] font-nav-wide uppercase flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Close drawer"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 md:p-7 space-y-6 flex-1">
              {/* Printable Invoice Header */}
              <div className="hidden print:block border-b border-[#101211] pb-4 mb-4">
                <h1 className="font-wordmark text-2xl">{settings.brandName || 'EMEREX'}</h1>
                <p className="text-xs">Invoice / Packing Slip · {selectedOrder.emerexOrderId}</p>
                <p className="text-xs">{settings.contactPhone} · {settings.contactEmail}</p>
              </div>

              {/* Customer Delivery Info */}
              <div className="border border-[#E5E7E4] bg-[#F7F7F4] p-4 space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-label text-[10px] text-[#101211]/60">Customer & Delivery</p>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        'Order summary',
                        `${selectedOrder.emerexOrderId}\n${selectedOrder.customerName}\n${selectedOrder.phone}\n${selectedOrder.address}, ${selectedOrder.city}, ${selectedOrder.district}\nCOD: ${formatBDT(selectedOrder.total)}`
                      )
                    }
                    className="no-print text-xs font-medium text-[#008F5A] flex items-center gap-1 hover:underline"
                  >
                    {copiedKey === 'Order summary' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copy Info
                  </button>
                </div>
                <p className="font-semibold">{selectedOrder.customerName}</p>
                <p className="tabular-nums">
                  Phone: {selectedOrder.phone}
                  {selectedOrder.whatsapp ? ` · WhatsApp: ${selectedOrder.whatsapp}` : ''}
                </p>
                <p>
                  {selectedOrder.address}, {selectedOrder.city}, {selectedOrder.district}{' '}
                  {selectedOrder.postalCode || ''}
                </p>
                {selectedOrder.instructions && (
                  <p className="text-xs text-[#101211]/65 italic">
                    Note: {selectedOrder.instructions}
                  </p>
                )}
              </div>

              {/* Ordered Items */}
              <div className="border border-[#E5E7E4] divide-y divide-[#E5E7E4]">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="p-3.5 flex justify-between text-sm gap-4">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-[#101211]/60">
                        Size {item.size} · {item.color} · SKU {item.sku} · Qty {item.quantity}
                      </p>
                    </div>
                    <p className="font-semibold tabular-nums">
                      {formatBDT(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                ))}
                <div className="p-3.5 bg-[#F7F7F4] space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatBDT(selectedOrder.subtotal)}</span>
                  </div>
                  {selectedOrder.discount > 0 && (
                    <div className="flex justify-between text-[#008F5A]">
                      <span>Discount</span>
                      <span className="tabular-nums">-{formatBDT(selectedOrder.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Delivery ({selectedOrder.deliveryZoneName})</span>
                    <span className="tabular-nums">{formatBDT(selectedOrder.deliveryCharge)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-[#E5E7E4]">
                    <span>Total (COD)</span>
                    <span className="tabular-nums">{formatBDT(selectedOrder.total)}</span>
                  </div>
                </div>
              </div>

              {/* WhatsApp Confirmation Action */}
              <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={buildWhatsappConfirmationUrl(selectedOrder, window.location.origin)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[46px] px-4 bg-[#008F5A] text-white font-nav-wide text-[10px] uppercase flex items-center justify-center gap-2 hover:bg-[#007549]"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send Confirmation via WhatsApp
                </a>
                {editSteadfastId.trim() && (
                  <a
                    href={buildWhatsappCourierUrl(
                      { ...selectedOrder, steadfastTrackingId: editSteadfastId.trim() },
                      settings.steadfastTrackingUrl
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[46px] px-4 border border-[#008F5A] text-[#008F5A] font-nav-wide text-[10px] uppercase flex items-center justify-center gap-2 hover:bg-[#008F5A] hover:text-white transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Send Courier WhatsApp
                  </a>
                )}
              </div>

              {/* Admin Controls: Status, Steadfast ID, Payment, Notes */}
              <div className="no-print space-y-4 border-t border-[#E5E7E4] pt-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="font-label text-[10px] text-[#101211]/65">Order Status</span>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                      className="w-full min-h-[44px] border border-[#E5E7E4] px-3 text-sm bg-white"
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-label text-[10px] text-[#101211]/65">Payment Status</span>
                    <select
                      value={editPaymentStatus}
                      onChange={(e) => setEditPaymentStatus(e.target.value as PaymentStatus)}
                      className="w-full min-h-[44px] border border-[#E5E7E4] px-3 text-sm bg-white"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                      <option value="Refunded">Refunded</option>
                    </select>
                  </label>
                </div>

                {/* Steadfast Tracking Workflow */}
                <div className="border border-[#E5E7E4] bg-[#F7F7F4] p-4 space-y-3">
                  <p className="font-label text-[10px] text-[#101211]/70">
                    Steadfast Courier Tracking ID (Manual Entry)
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editSteadfastId}
                      onChange={(e) => setEditSteadfastId(e.target.value)}
                      placeholder="Enter Steadfast consignment/tracking code"
                      className="flex-1 min-h-[42px] border border-[#E5E7E4] bg-white px-3 text-sm font-mono"
                    />
                    {editSteadfastId.trim() && (
                      <button
                        type="button"
                        onClick={() => copyText('Steadfast ID', editSteadfastId.trim())}
                        className="min-h-[42px] px-3 border border-[#101211] bg-white text-xs"
                        aria-label="Copy Steadfast tracking ID"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={saving || !editSteadfastId.trim()}
                    onClick={() => handleSave('Handed to Courier')}
                    className="min-h-[40px] px-4 bg-[#101211] text-white text-[10px] font-nav-wide uppercase disabled:opacity-40"
                  >
                    Save ID & Mark Handed to Courier
                  </button>
                </div>

                <label className="block space-y-1">
                  <span className="font-label text-[10px] text-[#101211]/65">
                    Internal Admin Notes (never visible to customers)
                  </span>
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Packaging check, call log, courier pickup details..."
                    className="w-full border border-[#E5E7E4] p-3 text-sm"
                  />
                </label>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave()}
                  className="w-full min-h-[48px] bg-[#101211] text-white font-nav-wide text-xs uppercase hover:bg-[#008F5A] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Order Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
