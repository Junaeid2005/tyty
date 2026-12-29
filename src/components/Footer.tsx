import React from 'react';
import { useStore } from '../lib/storeContext';

export const Footer: React.FC = () => {
  const { settings, navigate, reducedMotion, toggleReducedMotion, isAdmin } = useStore();

  return (
    <footer className="no-print bg-[#101211] text-[#F7F7F4] border-t border-[#1F2321] mt-16">
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <div className="font-wordmark text-2xl tracking-[0.08em]">
            {settings.brandName || 'EMEREX'}
          </div>
          <p className="text-sm text-[#F7F7F4]/70 leading-relaxed max-w-xs">
            Engineered football jerseys and technical matchday apparel built for speed, breathability, and everyday play.
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="font-label text-[11px] text-[#F7F7F4]/50">Store</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <button
                type="button"
                onClick={() => navigate({ view: 'shop' })}
                className="text-[#F7F7F4]/85 hover:text-[#008F5A] transition-colors min-h-[32px]"
              >
                Shop All
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate({ view: 'shop', category: 'jerseys' })}
                className="text-[#F7F7F4]/85 hover:text-[#008F5A] transition-colors min-h-[32px]"
              >
                Football Jerseys
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate({ view: 'shop', category: 'shorts' })}
                className="text-[#F7F7F4]/85 hover:text-[#008F5A] transition-colors min-h-[32px]"
              >
                Matchday Shorts
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate({ view: 'track' })}
                className="text-[#F7F7F4]/85 hover:text-[#008F5A] transition-colors min-h-[32px]"
              >
                Track Order
              </button>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="font-label text-[11px] text-[#F7F7F4]/50">Support</h2>
          <ul className="space-y-2 text-sm text-[#F7F7F4]/75">
            <li>{settings.contactPhone}</li>
            <li>{settings.contactEmail}</li>
            <li className="pt-1 text-xs leading-relaxed text-[#F7F7F4]/55">
              Cash on Delivery nationwide across Bangladesh. 7-day size exchange.
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="font-label text-[11px] text-[#F7F7F4]/50">Preferences & Portal</h2>
          <div className="flex flex-col items-start gap-2.5 text-sm">
            <button
              type="button"
              onClick={toggleReducedMotion}
              className="text-[#F7F7F4]/80 hover:text-[#008F5A] transition-colors underline underline-offset-4"
            >
              Reduced Motion: {reducedMotion ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'account' })}
              className="text-[#F7F7F4]/80 hover:text-[#008F5A] transition-colors"
            >
              Customer Account
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'admin' })}
              className="text-[#F7F7F4]/60 hover:text-[#008F5A] transition-colors text-xs"
            >
              {isAdmin ? 'Open Admin Portal' : 'Store Admin'}
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#1F2321]">
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F7F7F4]/50">
          <p>&copy; {new Date().getFullYear()} {settings.brandName || 'EMEREX'}. All rights reserved.</p>
          <div className="flex items-center gap-5">
            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F7F7F4]"
              >
                Instagram
              </a>
            )}
            {settings.facebookUrl && (
              <a
                href={settings.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F7F7F4]"
              >
                Facebook
              </a>
            )}
            {settings.tiktokUrl && (
              <a
                href={settings.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F7F7F4]"
              >
                TikTok
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
