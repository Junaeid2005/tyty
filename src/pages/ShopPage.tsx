import React, { useMemo, useState } from 'react';
import { Filter, Search, X } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../lib/storeContext';
import { formatBDT, getEffectivePrice } from '../lib/utils';

export const ShopPage: React.FC = () => {
  const { products, categories, collections, route, navigate } = useStore();
  const initialCategory = route.view === 'shop' ? route.category || '' : '';
  const initialCollection = route.view === 'shop' ? route.collection || '' : '';
  const initialSearch = route.view === 'shop' ? route.search || '' : '';

  const [query, setQuery] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedCollection, setSelectedCollection] = useState(initialCollection);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState(5000);
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc' | 'best-selling'>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status === 'published'),
    [products]
  );

  const allSizes = useMemo(() => {
    const s = new Set<string>();
    for (const p of publishedProducts) for (const v of p.variants) s.add(v.size);
    return Array.from(s);
  }, [publishedProducts]);

  const allColors = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of publishedProducts) {
      for (const v of p.variants) if (!m.has(v.color)) m.set(v.color, v.colorHex);
    }
    return Array.from(m.entries()).map(([color, hex]) => ({ color, hex }));
  }, [publishedProducts]);

  const filtered = useMemo(() => {
    let list = publishedProducts.filter((p) => {
      const effective = getEffectivePrice(p.price, p.salePrice);
      if (effective > maxPrice) return false;
      if (selectedCategory) {
        const cat = categories.find((c) => c.slug === selectedCategory || c.id === selectedCategory);
        if (cat && p.categoryId !== cat.id && p.categoryName.toLowerCase() !== selectedCategory.toLowerCase()) {
          return false;
        }
      }
      if (selectedCollection) {
        const col = collections.find(
          (c) => c.slug === selectedCollection || c.id === selectedCollection
        );
        if (col && p.collectionId !== col.id) return false;
      }
      if (query.trim()) {
        const q = query.toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          (p.collectionName || '').toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (selectedSize && !p.variants.some((v) => v.size === selectedSize && v.stock > 0)) {
        return false;
      }
      if (selectedColor && !p.variants.some((v) => v.color === selectedColor)) {
        return false;
      }
      if (onlyInStock && !p.variants.some((v) => v.stock > 0)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort(
        (a, b) => getEffectivePrice(a.price, a.salePrice) - getEffectivePrice(b.price, b.salePrice)
      );
    } else if (sortBy === 'price-desc') {
      list = [...list].sort(
        (a, b) => getEffectivePrice(b.price, b.salePrice) - getEffectivePrice(a.price, a.salePrice)
      );
    } else if (sortBy === 'best-selling') {
      list = [...list].sort((a, b) => Number(b.bestSelling) - Number(a.bestSelling));
    } else {
      list = [...list].sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
    }
    return list;
  }, [
    publishedProducts,
    categories,
    collections,
    selectedCategory,
    selectedCollection,
    query,
    selectedSize,
    selectedColor,
    onlyInStock,
    maxPrice,
    sortBy,
  ]);

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('');
    setSelectedCollection('');
    setSelectedSize('');
    setSelectedColor('');
    setOnlyInStock(false);
    setMaxPrice(5000);
    setSortBy('newest');
  };

  const activeFilterCount = [
    selectedCategory,
    selectedCollection,
    selectedSize,
    selectedColor,
    onlyInStock ? '1' : '',
    maxPrice < 5000 ? '1' : '',
  ].filter(Boolean).length;

  const FilterPanel = (
    <div className="space-y-6">
      <div>
        <p className="font-label text-[10px] text-[#101211]/60 mb-3">Categories</p>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`min-h-[38px] text-left text-sm px-2 transition-colors ${
              !selectedCategory
                ? 'bg-[#101211] text-white font-medium'
                : 'text-[#101211] hover:bg-[#E5E7E4]/50'
            }`}
          >
            All Categories
          </button>
          {categories.filter((c) => c.active).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`min-h-[38px] text-left text-sm px-2 transition-colors ${
                selectedCategory === cat.slug
                  ? 'bg-[#101211] text-white font-medium'
                  : 'text-[#101211] hover:bg-[#E5E7E4]/50'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="font-label text-[10px] text-[#101211]/60 mb-3">Collections</p>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setSelectedCollection('')}
            className={`min-h-[38px] text-left text-sm px-2 transition-colors ${
              !selectedCollection
                ? 'bg-[#101211] text-white font-medium'
                : 'text-[#101211] hover:bg-[#E5E7E4]/50'
            }`}
          >
            All Collections
          </button>
          {collections.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => setSelectedCollection(col.slug)}
              className={`min-h-[38px] text-left text-sm px-2 transition-colors ${
                selectedCollection === col.slug
                  ? 'bg-[#101211] text-white font-medium'
                  : 'text-[#101211] hover:bg-[#E5E7E4]/50'
              }`}
            >
              {col.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="font-label text-[10px] text-[#101211]/60">Max Price</p>
          <span className="text-xs font-semibold tabular-nums">{formatBDT(maxPrice)}</span>
        </div>
        <input
          type="range"
          min={500}
          max={5000}
          step={100}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-[#008F5A]"
          aria-label="Maximum price filter"
        />
      </div>

      {allSizes.length > 0 && (
        <div>
          <p className="font-label text-[10px] text-[#101211]/60 mb-3">Size</p>
          <div className="flex flex-wrap gap-1.5">
            {allSizes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSelectedSize(selectedSize === s ? '' : s)}
                className={`min-w-[44px] min-h-[40px] px-2 border text-xs font-semibold ${
                  selectedSize === s
                    ? 'bg-[#008F5A] border-[#008F5A] text-white'
                    : 'bg-white border-[#E5E7E4] text-[#101211]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {allColors.length > 0 && (
        <div>
          <p className="font-label text-[10px] text-[#101211]/60 mb-3">Color</p>
          <div className="flex flex-wrap gap-2">
            {allColors.map((c) => (
              <button
                key={c.color}
                type="button"
                onClick={() => setSelectedColor(selectedColor === c.color ? '' : c.color)}
                className={`min-h-[38px] px-2.5 border flex items-center gap-1.5 text-xs ${
                  selectedColor === c.color
                    ? 'border-[#101211] bg-[#101211] text-white'
                    : 'border-[#E5E7E4] bg-white text-[#101211]'
                }`}
              >
                <span
                  className="w-3 h-3 border border-black/20"
                  style={{ backgroundColor: c.hex }}
                  aria-hidden="true"
                />
                <span>{c.color}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="flex items-center gap-2.5 text-sm cursor-pointer min-h-[40px]">
        <input
          type="checkbox"
          checked={onlyInStock}
          onChange={(e) => setOnlyInStock(e.target.checked)}
          className="w-4 h-4 accent-[#008F5A]"
        />
        <span>In stock only</span>
      </label>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="w-full min-h-[42px] border border-[#101211] text-xs font-nav-wide uppercase hover:bg-[#101211] hover:text-white transition-colors"
        >
          Clear Filters ({activeFilterCount})
        </button>
      )}
    </div>
  );

  return (
    <main className="max-w-[1440px] mx-auto px-4 md:px-8 py-8 md:py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E7E4]">
        <div>
          <p className="font-label text-[10px] text-[#008F5A] mb-2">
            EMEREX / CATALOG · {filtered.length} ITEM{filtered.length === 1 ? '' : 'S'}
          </p>
          <h1 className="font-display-condensed text-4xl md:text-6xl uppercase text-[#101211]">
            {selectedCategory
              ? categories.find((c) => c.slug === selectedCategory)?.name || 'Shop'
              : selectedCollection
                ? collections.find((c) => c.slug === selectedCollection)?.name || 'Collection'
                : 'Shop All'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] sm:w-64">
            <Search className="w-4 h-4 text-[#101211]/45 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products..."
              className="w-full min-h-[44px] bg-white border border-[#E5E7E4] pl-9 pr-3 text-sm focus:border-[#101211] outline-none"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            aria-label="Sort products"
            className="min-h-[44px] bg-white border border-[#E5E7E4] px-3 text-sm text-[#101211]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="best-selling">Sort: Best-selling</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>

          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="lg:hidden min-h-[44px] px-4 border border-[#101211] bg-white flex items-center gap-2 font-nav-wide text-[11px] uppercase"
          >
            <Filter className="w-4 h-4" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8">
        <aside className="hidden lg:block lg:col-span-3">{FilterPanel}</aside>

        <div className="lg:col-span-9">
          {filtered.length === 0 ? (
            <div className="bg-white border border-[#E5E7E4] p-12 text-center space-y-4">
              <p className="font-display-condensed text-2xl">No matching sportswear found</p>
              <p className="text-sm text-[#101211]/65">
                Try clearing your filters or searching a different keyword.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] px-6 bg-[#101211] text-white font-nav-wide text-xs uppercase"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
              {filtered.map((p) => {
                const effective = getEffectivePrice(p.price, p.salePrice);
                const hasSale =
                  typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price;
                const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate({ view: 'product', slug: p.slug })}
                    className="group text-left bg-white border border-[#E5E7E4] hover:border-[#101211] transition-colors flex flex-col"
                  >
                    <div className="aspect-[3/4] bg-[#F7F7F4] p-3 md:p-5 overflow-hidden flex items-center justify-center">
                      <SafeImage
                        src={p.images[0]?.url}
                        alt={p.name}
                        blendMultiply
                        className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3.5 md:p-4 flex-1 flex flex-col justify-between gap-2 border-t border-[#E5E7E4]">
                      <div>
                        <div className="flex items-center justify-between gap-2 font-label text-[10px] text-[#101211]/55 mb-1">
                          <span className="truncate">{p.categoryName}</span>
                          {totalStock <= 0 ? (
                            <span className="text-[#B91C1C]">Out of Stock</span>
                          ) : hasSale ? (
                            <span className="text-[#008F5A]">Sale</span>
                          ) : null}
                        </div>
                        <h3 className="text-[14px] md:text-[15px] font-semibold text-[#101211] leading-snug group-hover:text-[#008F5A] transition-colors">
                          {p.name}
                        </h3>
                      </div>
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-[15px] font-bold text-[#101211]">
                          {formatBDT(effective)}
                        </span>
                        {hasSale && (
                          <span className="text-xs text-[#101211]/45 line-through">
                            {formatBDT(p.price)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {filtersOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#101211]/50"
          onClick={() => setFiltersOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-0 bottom-0 w-[min(340px,90vw)] bg-[#F7F7F4] border-l border-[#E5E7E4] flex flex-col"
          >
            <div className="h-14 px-5 border-b border-[#E5E7E4] flex items-center justify-between">
              <span className="font-nav-wide text-xs uppercase">Filters</span>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{FilterPanel}</div>
            <div className="p-4 border-t border-[#E5E7E4] bg-white">
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="w-full min-h-[48px] bg-[#101211] text-white font-nav-wide text-xs uppercase"
              >
                Show {filtered.length} Results
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
