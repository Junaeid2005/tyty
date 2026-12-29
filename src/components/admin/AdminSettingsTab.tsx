import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { saveBanner, saveStoreSettings, updateBannerDelete, uploadEmerexAsset } from '../../lib/firestoreService';
import { useStore } from '../../lib/storeContext';
import { Banner, DeliveryZone, StoreSettings } from '../../lib/types';
import { makeSafeId } from '../../lib/utils';

interface Props {
  initialSettings: StoreSettings;
  banners: Banner[];
  onRefresh: () => Promise<void>;
}

export const AdminSettingsTab: React.FC<Props> = ({ initialSettings, banners, onRefresh }) => {
  const { showToast } = useStore();
  const [form, setForm] = useState<StoreSettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [bannerText, setBannerText] = useState('');
  const [steadfastStatus, setSteadfastStatus] = useState<{ mode: string; note: string } | null>(null);

  useEffect(() => {
    setForm(initialSettings);
  }, [initialSettings]);

  useEffect(() => {
    fetch('/api/integrations/steadfast')
      .then((r) => r.json())
      .then((d) => setSteadfastStatus({ mode: d.mode, note: d.note }))
      .catch(() => null);
  }, []);

  const handleUploadBrandAsset = async (field: 'logoUrl' | 'faviconUrl', file: File) => {
    try {
      const url = await uploadEmerexAsset('branding', 'store', file);
      setForm((prev) => ({ ...prev, [field]: url }));
      showToast('Asset uploaded');
    } catch {
      showToast('Upload failed — paste an HTTPS image URL instead');
    }
  };

  const updateZone = (idx: number, patch: Partial<DeliveryZone>) => {
    const next = [...form.deliveryZones];
    next[idx] = { ...next[idx], ...patch };
    setForm({ ...form, deliveryZones: next });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveStoreSettings(form);
      await onRefresh();
      showToast('Website settings saved');
    } catch {
      showToast('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {steadfastStatus && (
        <div className="bg-[#F7F7F4] border border-[#E5E7E4] p-4 text-xs text-[#101211]/75">
          <strong className="uppercase font-label text-[10px] text-[#008F5A] mr-2">
            Steadfast Integration ({steadfastStatus.mode === 'manual' ? 'Manual Mode' : 'API Ready'})
          </strong>
          {steadfastStatus.note}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-[#E5E7E4] p-5 md:p-8 space-y-6">
        <div className="space-y-4">
          <h2 className="font-display-condensed text-2xl uppercase">Brand & Headings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="font-label text-[10px]">Brand Name</span>
              <input
                value={form.brandName}
                onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-label text-[10px]">Official Steadfast Tracking URL</span>
              <input
                value={form.steadfastTrackingUrl}
                onChange={(e) => setForm({ ...form, steadfastTrackingUrl: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-label text-[10px]">Logo URL (leave empty for EMEREX wordmark)</span>
              <div className="flex gap-2">
                <input
                  value={form.logoUrl}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  className="flex-1 min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
                />
                <label className="min-h-[42px] px-3 border border-[#101211] flex items-center cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadBrandAsset('logoUrl', f);
                    }}
                  />
                </label>
              </div>
            </label>
            <label className="block space-y-1">
              <span className="font-label text-[10px]">Favicon URL</span>
              <div className="flex gap-2">
                <input
                  value={form.faviconUrl}
                  onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
                  className="flex-1 min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
                />
                <label className="min-h-[42px] px-3 border border-[#101211] flex items-center cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadBrandAsset('faviconUrl', f);
                    }}
                  />
                </label>
              </div>
            </label>
            <label className="block space-y-1">
              <span className="font-label text-[10px]">Jersey Rail Kicker</span>
              <input
                value={form.railKicker}
                onChange={(e) => setForm({ ...form, railKicker: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-label text-[10px]">Jersey Rail Headline</span>
              <input
                value={form.railHeadline}
                onChange={(e) => setForm({ ...form, railHeadline: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-label text-[10px]">Matchday Looks Headline</span>
              <input
                value={form.looksHeadline}
                onChange={(e) => setForm({ ...form, looksHeadline: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
              />
            </label>
          </div>
        </div>

        <div className="space-y-4 border-t border-[#E5E7E4] pt-5">
          <h2 className="font-display-condensed text-2xl uppercase">Contact & Social Links</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              placeholder="Contact Phone"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              placeholder="WhatsApp Number"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              placeholder="Support Email"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              value={form.instagramUrl}
              onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
              placeholder="Instagram URL"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              value={form.facebookUrl}
              onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
              placeholder="Facebook URL"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              value={form.tiktokUrl}
              onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })}
              placeholder="TikTok URL"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
          </div>
        </div>

        <div className="space-y-4 border-t border-[#E5E7E4] pt-5">
          <h2 className="font-display-condensed text-2xl uppercase">Delivery Zones & Charges (BDT)</h2>
          <div className="space-y-3">
            {form.deliveryZones.map((zone, idx) => (
              <div key={zone.id} className="grid grid-cols-1 sm:grid-cols-4 gap-2 border border-[#E5E7E4] p-3 bg-[#F7F7F4]/60">
                <input
                  value={zone.name}
                  onChange={(e) => updateZone(idx, { name: e.target.value })}
                  placeholder="Zone Name"
                  className="min-h-[38px] border border-[#E5E7E4] bg-white px-2.5 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={zone.charge}
                  onChange={(e) => updateZone(idx, { charge: Math.max(0, Number(e.target.value)) })}
                  placeholder="Charge (BDT)"
                  className="min-h-[38px] border border-[#E5E7E4] bg-white px-2.5 text-sm tabular-nums"
                />
                <input
                  value={zone.estimatedDays}
                  onChange={(e) => updateZone(idx, { estimatedDays: e.target.value })}
                  placeholder="ETA (e.g., 1–2 days)"
                  className="min-h-[38px] border border-[#E5E7E4] bg-white px-2.5 text-sm"
                />
                <input
                  value={zone.districts.join(', ')}
                  onChange={(e) =>
                    updateZone(idx, {
                      districts: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Districts (comma-sep)"
                  className="min-h-[38px] border border-[#E5E7E4] bg-white px-2.5 text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 border-t border-[#E5E7E4] pt-5">
          <h2 className="font-display-condensed text-2xl uppercase">Policies</h2>
          <label className="block space-y-1">
            <span className="font-label text-[10px]">Delivery Policy</span>
            <textarea
              rows={3}
              value={form.deliveryPolicy}
              onChange={(e) => setForm({ ...form, deliveryPolicy: e.target.value })}
              className="w-full border border-[#E5E7E4] p-3 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-label text-[10px]">Return & Exchange Policy</span>
            <textarea
              rows={3}
              value={form.returnPolicy}
              onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })}
              className="w-full border border-[#E5E7E4] p-3 text-sm"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[48px] px-8 bg-[#008F5A] text-white font-nav-wide text-xs uppercase hover:bg-[#007549] disabled:opacity-60"
        >
          {saving ? 'Saving Settings...' : 'Save Website Settings'}
        </button>
      </form>

      {/* Banners Manager */}
      <div className="bg-white border border-[#E5E7E4] p-5 md:p-7 space-y-4">
        <h2 className="font-display-condensed text-2xl uppercase">Announcement Banners</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!bannerText.trim()) return;
            await saveBanner({
              id: makeSafeId('banner'),
              text: bannerText.trim(),
              linkUrl: '/shop',
              active: true,
              sortOrder: banners.length + 1,
            });
            setBannerText('');
            await onRefresh();
            showToast('Banner added');
          }}
          className="flex gap-2"
        >
          <input
            value={bannerText}
            onChange={(e) => setBannerText(e.target.value)}
            placeholder="Announcement bar text"
            className="flex-1 min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
          />
          <button type="submit" className="min-h-[42px] px-5 bg-[#101211] text-white font-nav-wide text-xs uppercase">
            Add
          </button>
        </form>
        <div className="divide-y divide-[#E5E7E4]">
          {banners.map((b) => (
            <div key={b.id} className="py-3 flex items-center justify-between gap-3 text-sm">
              <span>{b.text}</span>
              <button
                type="button"
                onClick={async () => {
                  await updateBannerDelete(b.id);
                  await onRefresh();
                  showToast('Banner deleted');
                }}
                className="text-xs text-[#B91C1C] hover:underline shrink-0"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
