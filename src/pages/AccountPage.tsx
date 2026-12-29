import React, { useEffect, useState } from 'react';
import { ExternalLink, LogOut, Plus, Trash2 } from 'lucide-react';
import {
  deleteAddress,
  fetchCustomerOrders,
  fetchLinkedGuestOrders,
  fetchSavedAddresses,
  fetchTrackingByHashDirect,
  fetchUserProfile,
  linkVerifiedGuestOrder,
  saveAddress,
  upsertUserProfile,
} from '../lib/firestoreService';
import { useStore } from '../lib/storeContext';
import { OrderRecord, OrderTrackingRecord, SavedAddress } from '../lib/types';
import {
  BD_DISTRICTS,
  computeTrackingHash,
  formatBDT,
  formatDateTime,
  isValidBdPhone,
  makeSafeId,
  normalizeBdPhone,
} from '../lib/utils';

export const AccountPage: React.FC = () => {
  const { user, authReady, settings, isAdmin, signInWithGoogle, signOutUser, navigate, showToast } =
    useStore();

  const [tab, setTab] = useState<'orders' | 'profile' | 'addresses' | 'link'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [linkedOrders, setLinkedOrders] = useState<OrderTrackingRecord[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Profile fields
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');

  // New address fields
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrDistrict, setAddrDistrict] = useState('Dhaka');
  const [addrCity, setAddrCity] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrPostal, setAddrPostal] = useState('');

  // Link guest order fields
  const [linkOrderId, setLinkOrderId] = useState('');
  const [linkPhone, setLinkPhone] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const loadAccountData = async (uid: string) => {
    setLoadingData(true);
    try {
      const [profile, myOrders, myLinked, myAddrs] = await Promise.all([
        fetchUserProfile(uid),
        fetchCustomerOrders(uid).catch(() => []),
        fetchLinkedGuestOrders(uid).catch(() => []),
        fetchSavedAddresses(uid).catch(() => []),
      ]);
      setDisplayName(profile?.displayName || user?.displayName || '');
      setPhone(profile?.phone || '');
      setWhatsapp(profile?.whatsapp || '');
      setOrders(myOrders);
      setLinkedOrders(myLinked);
      setAddresses(myAddrs);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (authReady && user) {
      loadAccountData(user.uid);
    }
  }, [authReady, user?.uid]);

  if (!authReady) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-[#101211]/60">
        Loading account...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 md:py-24">
        <div className="bg-white border border-[#E5E7E4] p-8 md:p-10 space-y-6 text-center">
          <p className="font-label text-[10px] text-[#008F5A]">Optional Customer Account</p>
          <h1 className="font-display-condensed text-4xl uppercase">Sign in to Emerex</h1>
          <p className="text-sm text-[#101211]/65 leading-relaxed">
            Sign in with Google to save delivery addresses, view your order history, and securely link previous guest orders. Guest checkout is always available without an account.
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="w-full min-h-[50px] bg-[#101211] text-white font-nav-wide text-xs uppercase hover:bg-[#008F5A] transition-colors"
          >
            Continue with Google
          </button>
          <div className="pt-3 border-t border-[#E5E7E4] flex justify-center gap-6 text-xs">
            <button
              type="button"
              onClick={() => navigate({ view: 'track' })}
              className="underline underline-offset-4 text-[#101211]/70 hover:text-[#008F5A]"
            >
              Track a Guest Order
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'shop' })}
              className="underline underline-offset-4 text-[#101211]/70 hover:text-[#008F5A]"
            >
              Continue as Guest
            </button>
          </div>
        </div>
      </main>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertUserProfile({
        uid: user.uid,
        displayName: displayName.trim(),
        email: user.email || '',
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        photoURL: user.photoURL || '',
      });
      showToast('Profile saved');
    } catch {
      showToast('Could not save profile');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidBdPhone(addrPhone)) {
      showToast('Enter a valid Bangladesh phone number');
      return;
    }
    const newAddr: SavedAddress = {
      id: makeSafeId('addr'),
      label: addrLabel.trim() || 'Home',
      fullName: addrName.trim(),
      phone: normalizeBdPhone(addrPhone),
      district: addrDistrict,
      city: addrCity.trim(),
      address: addrLine.trim(),
      postalCode: addrPostal.trim(),
      isDefault: addresses.length === 0,
    };
    try {
      await saveAddress(user.uid, newAddr);
      setAddresses((prev) => [...prev, newAddr]);
      setAddrName('');
      setAddrPhone('');
      setAddrCity('');
      setAddrLine('');
      setAddrPostal('');
      showToast('Address saved');
    } catch {
      showToast('Could not save address');
    }
  };

  const handleLinkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError(null);
    const cleanId = linkOrderId.trim().toUpperCase();
    const cleanPhone = normalizeBdPhone(linkPhone);
    if (!/^EMX-[0-9]{8}-[A-Z0-9]{4,8}$/.test(cleanId) || !isValidBdPhone(cleanPhone)) {
      setLinkError('Enter a valid Emerex Order ID and the matching Bangladesh phone number.');
      return;
    }
    try {
      const hash = await computeTrackingHash(cleanId, cleanPhone);
      const record = await fetchTrackingByHashDirect(hash);
      if (!record) {
        setLinkError('No order matched that Order ID and phone number.');
        return;
      }
      await linkVerifiedGuestOrder(user.uid, hash, record.emerexOrderId);
      setLinkedOrders((prev) => {
        if (prev.some((o) => o.lookupHash === hash)) return prev;
        return [record, ...prev];
      });
      setLinkOrderId('');
      setLinkPhone('');
      showToast(`Linked ${record.emerexOrderId} to your account`);
      setTab('orders');
    } catch {
      setLinkError('Unable to verify and link order right now.');
    }
  };

  return (
    <main className="max-w-[1100px] mx-auto px-4 md:px-8 py-8 md:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E7E4] pb-5">
        <div>
          <p className="font-label text-[10px] text-[#008F5A] mb-1">MY ACCOUNT</p>
          <h1 className="font-display-condensed text-4xl md:text-5xl uppercase">
            {user.displayName || user.email}
          </h1>
          <p className="text-xs text-[#101211]/60 mt-1">{user.email}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate({ view: 'admin' })}
              className="min-h-[42px] px-4 bg-[#008F5A] text-white font-nav-wide text-[10px] uppercase"
            >
              Admin Portal
            </button>
          )}
          <button
            type="button"
            onClick={signOutUser}
            className="min-h-[42px] px-4 border border-[#101211] font-nav-wide text-[10px] uppercase flex items-center gap-1.5 hover:bg-[#101211] hover:text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto no-scrollbar border-b border-[#E5E7E4] gap-1">
        {[
          { id: 'orders' as const, label: 'Orders' },
          { id: 'link' as const, label: 'Link Guest Order' },
          { id: 'addresses' as const, label: 'Saved Addresses' },
          { id: 'profile' as const, label: 'Profile' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] px-4 font-nav-wide text-[11px] uppercase whitespace-nowrap border-b-2 transition-colors ${
              tab === t.id
                ? 'border-[#008F5A] text-[#008F5A]'
                : 'border-transparent text-[#101211]/65 hover:text-[#101211]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loadingData ? (
        <p className="text-sm text-[#101211]/60 py-6">Loading your records...</p>
      ) : tab === 'orders' ? (
        <div className="space-y-6">
          {orders.length === 0 && linkedOrders.length === 0 ? (
            <div className="bg-white border border-[#E5E7E4] p-10 text-center space-y-4">
              <p className="font-display-condensed text-2xl">No orders yet</p>
              <p className="text-sm text-[#101211]/65">
                Orders placed while signed in appear here automatically. You can also link a previous guest order by verifying its phone number.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setTab('link')}
                  className="min-h-[44px] px-5 border border-[#101211] font-nav-wide text-[11px] uppercase"
                >
                  Link Guest Order
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'shop' })}
                  className="min-h-[44px] px-5 bg-[#008F5A] text-white font-nav-wide text-[11px] uppercase"
                >
                  Start Shopping
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <div key={ord.id} className="bg-white border border-[#E5E7E4] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7E4] pb-3">
                    <div>
                      <p className="font-mono text-base font-bold tabular-nums">{ord.emerexOrderId}</p>
                      <p className="text-xs text-[#101211]/55">{formatDateTime(ord.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold uppercase text-[#008F5A]">{ord.status}</p>
                      <p className="text-sm font-bold tabular-nums">{formatBDT(ord.total)}</p>
                    </div>
                  </div>
                  <div className="text-xs text-[#101211]/75 space-y-1">
                    {ord.items.map((item, i) => (
                      <p key={i}>
                        {item.name} ({item.size}, {item.color}) × {item.quantity}
                      </p>
                    ))}
                  </div>
                  {ord.steadfastTrackingId && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7E4]">
                      <span className="text-xs font-mono">
                        Steadfast: <strong>{ord.steadfastTrackingId}</strong>
                      </span>
                      <a
                        href={settings.steadfastTrackingUrl || 'https://steadfast.com.bd/track'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#008F5A] hover:underline"
                      >
                        Track with Steadfast <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              ))}

              {linkedOrders.map((ord) => (
                <div key={ord.lookupHash} className="bg-white border border-[#E5E7E4] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7E4] pb-3">
                    <div>
                      <p className="font-label text-[9px] text-[#101211]/50 mb-0.5">Linked Guest Order</p>
                      <p className="font-mono text-base font-bold tabular-nums">{ord.emerexOrderId}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold uppercase text-[#008F5A]">{ord.status}</p>
                      <p className="text-sm font-bold tabular-nums">{formatBDT(ord.total)}</p>
                    </div>
                  </div>
                  {ord.steadfastTrackingId && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono">
                        Steadfast: <strong>{ord.steadfastTrackingId}</strong>
                      </span>
                      <a
                        href={settings.steadfastTrackingUrl || 'https://steadfast.com.bd/track'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#008F5A] hover:underline"
                      >
                        Track with Steadfast <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'link' ? (
        <form onSubmit={handleLinkOrder} className="bg-white border border-[#E5E7E4] p-6 max-w-lg space-y-4">
          <h2 className="font-display-condensed text-2xl uppercase">Link a Previous Guest Order</h2>
          <p className="text-xs text-[#101211]/65 leading-relaxed">
            Verify ownership by entering both your Emerex Order ID and the Bangladesh phone number used when placing the order.
          </p>
          <label className="block space-y-1.5">
            <span className="font-label text-[10px] text-[#101211]/70">Emerex Order ID</span>
            <input
              type="text"
              required
              value={linkOrderId}
              onChange={(e) => setLinkOrderId(e.target.value.toUpperCase())}
              placeholder="EMX-20261229-8F4K"
              className="w-full min-h-[44px] border border-[#E5E7E4] px-3 text-sm font-mono uppercase"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="font-label text-[10px] text-[#101211]/70">Order Phone Number</span>
            <input
              type="tel"
              required
              value={linkPhone}
              onChange={(e) => setLinkPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full min-h-[44px] border border-[#E5E7E4] px-3 text-sm tabular-nums"
            />
          </label>
          {linkError && <p className="text-xs text-[#B91C1C]">{linkError}</p>}
          <button
            type="submit"
            className="min-h-[46px] px-6 bg-[#008F5A] text-white font-nav-wide text-xs uppercase"
          >
            Verify & Link Order
          </button>
        </form>
      ) : tab === 'addresses' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div className="space-y-3">
            {addresses.length === 0 ? (
              <p className="text-sm text-[#101211]/60 bg-white border border-[#E5E7E4] p-6">
                No saved addresses yet.
              </p>
            ) : (
              addresses.map((a) => (
                <div key={a.id} className="bg-white border border-[#E5E7E4] p-5 flex justify-between gap-4">
                  <div className="text-sm space-y-1">
                    <p className="font-label text-[10px] text-[#008F5A]">{a.label}</p>
                    <p className="font-semibold">{a.fullName}</p>
                    <p className="text-xs tabular-nums text-[#101211]/70">{a.phone}</p>
                    <p className="text-xs text-[#101211]/70">
                      {a.address}, {a.city}, {a.district} {a.postalCode || ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete address"
                    onClick={async () => {
                      await deleteAddress(user.uid, a.id);
                      setAddresses((prev) => prev.filter((x) => x.id !== a.id));
                      showToast('Address removed');
                    }}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#101211]/50 hover:text-[#B91C1C]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddAddress} className="bg-white border border-[#E5E7E4] p-6 space-y-3">
            <h2 className="font-display-condensed text-2xl uppercase">Add Address</h2>
            <input
              required
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              placeholder="Label (Home, Office)"
              className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              required
              value={addrName}
              onChange={(e) => setAddrName(e.target.value)}
              placeholder="Recipient Full Name"
              className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              required
              value={addrPhone}
              onChange={(e) => setAddrPhone(e.target.value)}
              placeholder="Phone (017XXXXXXXX)"
              className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm tabular-nums"
            />
            <select
              value={addrDistrict}
              onChange={(e) => setAddrDistrict(e.target.value)}
              className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm bg-white"
            >
              {BD_DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <input
              required
              value={addrCity}
              onChange={(e) => setAddrCity(e.target.value)}
              placeholder="City / Area"
              className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <textarea
              required
              rows={2}
              value={addrLine}
              onChange={(e) => setAddrLine(e.target.value)}
              placeholder="Full Street Address"
              className="w-full border border-[#E5E7E4] p-3 text-sm"
            />
            <input
              value={addrPostal}
              onChange={(e) => setAddrPostal(e.target.value)}
              placeholder="Postal Code (optional)"
              className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] bg-[#101211] text-white font-nav-wide text-xs uppercase flex items-center justify-center gap-2 hover:bg-[#008F5A]"
            >
              <Plus className="w-4 h-4" /> Save Address
            </button>
          </form>
        </div>
      ) : (
        <form onSubmit={handleSaveProfile} className="bg-white border border-[#E5E7E4] p-6 max-w-lg space-y-4">
          <h2 className="font-display-condensed text-2xl uppercase">Profile Details</h2>
          <label className="block space-y-1">
            <span className="font-label text-[10px] text-[#101211]/65">Display Name</span>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] border border-[#E5E7E4] px-3 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-label text-[10px] text-[#101211]/65">Email</span>
            <input
              disabled
              value={user.email || ''}
              className="w-full min-h-[44px] border border-[#E5E7E4] px-3 text-sm bg-[#F7F7F4] text-[#101211]/60"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-label text-[10px] text-[#101211]/65">Phone</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full min-h-[44px] border border-[#E5E7E4] px-3 text-sm tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-label text-[10px] text-[#101211]/65">WhatsApp</span>
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="If different"
              className="w-full min-h-[44px] border border-[#E5E7E4] px-3 text-sm tabular-nums"
            />
          </label>
          <button
            type="submit"
            className="min-h-[46px] px-6 bg-[#008F5A] text-white font-nav-wide text-xs uppercase"
          >
            Save Profile
          </button>
        </form>
      )}
    </main>
  );
};
