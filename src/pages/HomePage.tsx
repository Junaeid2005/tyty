import React from 'react';
import { ArrowRight } from 'lucide-react';
import { JerseyRail } from '../components/JerseyRail';
import { MatchdayLooks } from '../components/MatchdayLooks';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../lib/storeContext';

export const HomePage: React.FC = () => {
  const { categories, navigate } = useStore();
  const visibleCategories = categories.filter((c) => c.active).slice(0, 4);

  return (
    <main>
      <JerseyRail />
      <MatchdayLooks />

      {/* Clean category doorway strip */}
      <section aria-label="Shop by category" className="max-w-[1440px] mx-auto px-4 md:px-8 py-14 md:py-16">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="font-label text-[10px] md:text-[11px] text-[#101211]/55 mb-2">
              Browse Catalog
            </p>
            <h2 className="font-display-condensed text-3xl md:text-5xl uppercase text-[#101211]">
              Shop by Category
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate({ view: 'shop' })}
            className="min-h-[44px] flex items-center gap-1.5 font-nav-wide text-[11px] uppercase text-[#101211] hover:text-[#008F5A]"
          >
            <span>All Products</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate({ view: 'shop', category: cat.slug })}
              className="group text-left bg-white border border-[#E5E7E4] hover:border-[#101211] transition-colors flex flex-col"
            >
              <div className="aspect-[4/5] bg-[#F7F7F4] overflow-hidden p-3">
                <SafeImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  blendMultiply
                  className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4 flex items-center justify-between border-t border-[#E5E7E4]">
                <span className="font-nav-wide text-xs uppercase text-[#101211] group-hover:text-[#008F5A]">
                  {cat.name}
                </span>
                <span className="text-[#101211]/40 group-hover:text-[#008F5A]" aria-hidden="true">
                  →
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
};
