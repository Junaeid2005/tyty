import React, { useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { SafeImage } from '../SafeImage';
import {
  deleteCategoryDoc,
  deleteCollectionDoc,
  deleteLookDoc,
  deleteProductDoc,
  saveCategory,
  saveCollection,
  saveLook,
  saveProduct,
  uploadEmerexAsset,
} from '../../lib/firestoreService';
import { useStore } from '../../lib/storeContext';
import {
  Category,
  Collection,
  MatchdayLook,
  Product,
  ProductImage,
  ProductStatus,
  ProductVariant,
} from '../../lib/types';
import { formatBDT, makeSafeId, sanitizeSlug } from '../../lib/utils';

interface Props {
  products: Product[];
  categories: Category[];
  collections: Collection[];
  looks: MatchdayLook[];
  onRefresh: () => Promise<void>;
}

export const AdminCatalogTab: React.FC<Props> = ({
  products,
  categories,
  collections,
  looks,
  onRefresh,
}) => {
  const { showToast } = useStore();
  const [sub, setSub] = useState<'products' | 'categories' | 'collections' | 'looks'>('products');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingLook, setEditingLook] = useState<MatchdayLook | null>(null);
  const [uploading, setUploading] = useState(false);

  // Quick category/collection create state
  const [catName, setCatName] = useState('');
  const [colName, setColName] = useState('');
  const [colSeason, setColSeason] = useState('');

  const startNewProduct = () => {
    const id = makeSafeId('prod');
    setEditingProduct({
      id,
      slug: '',
      name: '',
      categoryId: categories[0]?.id || 'cat-jerseys',
      categoryName: categories[0]?.name || 'Jerseys',
      collectionId: collections[0]?.id || '',
      collectionName: collections[0]?.name || '',
      description: '',
      material: '',
      fit: '',
      sizeGuide: 'S: Chest 38" · M: Chest 40" · L: Chest 42" · XL: Chest 44"',
      price: 1500,
      salePrice: undefined,
      status: 'published',
      showOnRail: true,
      featured: false,
      bestSelling: false,
      newArrival: true,
      images: [],
      variants: [
        { sku: `EMX-${id.slice(-4).toUpperCase()}-M`, size: 'M', color: 'Black', colorHex: '#101211', stock: 10 },
        { sku: `EMX-${id.slice(-4).toUpperCase()}-L`, size: 'L', color: 'Black', colorHex: '#101211', stock: 10 },
      ],
    });
  };

  const handleProductFileUpload = async (file: File, role: ProductImage['role']) => {
    if (!editingProduct) return;
    setUploading(true);
    try {
      const url = await uploadEmerexAsset('products', editingProduct.id, file);
      setEditingProduct({
        ...editingProduct,
        images: [...editingProduct.images, { url, alt: `${editingProduct.name || 'Product'} ${role}`, role }],
      });
      showToast('Photo uploaded to Firebase Storage');
    } catch {
      showToast('Upload failed — verify Storage rules or paste an image URL instead');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name.trim()) return;
    const cat = categories.find((c) => c.id === editingProduct.categoryId);
    const col = collections.find((c) => c.id === editingProduct.collectionId);
    await saveProduct({
      ...editingProduct,
      slug: editingProduct.slug.trim() ? sanitizeSlug(editingProduct.slug) : sanitizeSlug(editingProduct.name),
      categoryName: cat?.name || editingProduct.categoryName || 'Sportswear',
      collectionName: col?.name || '',
    });
    setEditingProduct(null);
    await onRefresh();
    showToast('Product saved');
  };

  const startNewLook = () => {
    setEditingLook({
      id: makeSafeId('look'),
      title: '',
      subtitle: '',
      modelFrontImage: '',
      modelBackImage: '',
      productIds: [],
      bundleDiscountPercent: 0,
      active: true,
      sortOrder: looks.length + 1,
    });
  };

  const handleSaveLook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLook || !editingLook.title.trim()) return;
    await saveLook(editingLook);
    setEditingLook(null);
    await onRefresh();
    showToast('Matchday Look saved');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[#E5E7E4] pb-3">
        {[
          { id: 'products' as const, label: `Products (${products.length})` },
          { id: 'categories' as const, label: `Categories (${categories.length})` },
          { id: 'collections' as const, label: `Collections (${collections.length})` },
          { id: 'looks' as const, label: `Matchday Looks (${looks.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSub(item.id)}
            className={`min-h-[40px] px-4 text-xs font-nav-wide uppercase border transition-colors ${
              sub === item.id
                ? 'bg-[#101211] border-[#101211] text-white'
                : 'bg-white border-[#E5E7E4] text-[#101211] hover:border-[#101211]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* PRODUCTS */}
      {sub === 'products' && !editingProduct && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={startNewProduct}
              className="min-h-[44px] px-5 bg-[#008F5A] text-white font-nav-wide text-xs uppercase flex items-center gap-2 hover:bg-[#007549]"
            >
              <Plus className="w-4 h-4" /> Add Product
            </button>
          </div>
          <div className="bg-white border border-[#E5E7E4] overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[700px]">
              <thead className="bg-[#F7F7F4] border-b border-[#E5E7E4] text-[10px] font-label text-[#101211]/60">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Total Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Rail</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7E4]">
                {products.map((p) => {
                  const totalStock = p.variants.reduce((a, v) => a + v.stock, 0);
                  return (
                    <tr key={p.id} className="hover:bg-[#F7F7F4]/50">
                      <td className="py-3 px-4 flex items-center gap-3">
                        <div className="w-10 h-12 bg-[#F7F7F4] border border-[#E5E7E4] shrink-0 p-0.5">
                          <SafeImage src={p.images[0]?.url} alt={p.name} blendMultiply className="w-full h-full object-contain" />
                        </div>
                        <span className="font-semibold">{p.name}</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#101211]/70">{p.categoryName}</td>
                      <td className="py-3 px-4 tabular-nums">
                        {formatBDT(p.salePrice || p.price)}
                      </td>
                      <td className={`py-3 px-4 tabular-nums font-semibold ${totalStock <= 5 ? 'text-[#B91C1C]' : ''}`}>
                        {totalStock}
                      </td>
                      <td className="py-3 px-4 text-xs uppercase">{p.status}</td>
                      <td className="py-3 px-4 text-xs">{p.showOnRail ? 'Yes' : 'No'}</td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(p)}
                          className="text-xs font-semibold text-[#008F5A] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProductDoc(p.id);
                            await onRefresh();
                            showToast('Product deleted');
                          }}
                          className="text-xs font-semibold text-[#B91C1C] hover:underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRODUCT EDITOR */}
      {sub === 'products' && editingProduct && (
        <form onSubmit={handleSaveProduct} className="bg-white border border-[#E5E7E4] p-5 md:p-7 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E5E7E4] pb-3">
            <h2 className="font-display-condensed text-2xl uppercase">Edit Product</h2>
            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="text-xs underline"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className="font-label text-[10px]">Product Name *</span>
              <input
                required
                value={editingProduct.name}
                onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-label text-[10px]">URL Slug</span>
              <input
                value={editingProduct.slug}
                onChange={(e) => setEditingProduct({ ...editingProduct, slug: e.target.value })}
                placeholder="auto-generated-from-name"
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm font-mono"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-label text-[10px]">Category</span>
              <select
                value={editingProduct.categoryId}
                onChange={(e) => setEditingProduct({ ...editingProduct, categoryId: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-label text-[10px]">Collection</span>
              <select
                value={editingProduct.collectionId || ''}
                onChange={(e) => setEditingProduct({ ...editingProduct, collectionId: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm bg-white"
              >
                <option value="">None</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-label text-[10px]">Regular Price (BDT) *</span>
              <input
                type="number"
                required
                min={0}
                value={editingProduct.price}
                onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-label text-[10px]">Sale Price (BDT, optional)</span>
              <input
                type="number"
                min={0}
                value={editingProduct.salePrice ?? ''}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    salePrice: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-label text-[10px]">Status</span>
              <select
                value={editingProduct.status}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, status: e.target.value as ProductStatus })
                }
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm bg-white"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-label text-[10px]">Material</span>
              <input
                value={editingProduct.material}
                onChange={(e) => setEditingProduct({ ...editingProduct, material: e.target.value })}
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
              />
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="font-label text-[10px]">Description</span>
            <textarea
              rows={3}
              value={editingProduct.description}
              onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
              className="w-full border border-[#E5E7E4] p-3 text-sm"
            />
          </label>

          <div className="flex flex-wrap gap-5 text-sm">
            {[
              ['showOnRail', 'Show on Jersey Rail'],
              ['featured', 'Featured'],
              ['bestSelling', 'Best Selling'],
              ['newArrival', 'New Arrival'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean((editingProduct as any)[key])}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, [key]: e.target.checked } as Product)
                  }
                  className="w-4 h-4 accent-[#008F5A]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          {/* Images */}
          <div className="space-y-3 border-t border-[#E5E7E4] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-label text-[10px]">Product Images (Front, Back, Cutout)</p>
              <label className="min-h-[38px] px-3 border border-[#101211] text-xs font-nav-wide uppercase flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleProductFileUpload(f, 'front');
                  }}
                />
              </label>
            </div>
            {editingProduct.images.map((img, i) => (
              <div key={i} className="flex flex-col sm:flex-row gap-2 items-center">
                <input
                  value={img.url}
                  onChange={(e) => {
                    const next = [...editingProduct.images];
                    next[i] = { ...next[i], url: e.target.value };
                    setEditingProduct({ ...editingProduct, images: next });
                  }}
                  placeholder="Image URL"
                  className="flex-1 w-full min-h-[38px] border border-[#E5E7E4] px-2.5 text-xs"
                />
                <select
                  value={img.role}
                  onChange={(e) => {
                    const next = [...editingProduct.images];
                    next[i] = { ...next[i], role: e.target.value as ProductImage['role'] };
                    setEditingProduct({ ...editingProduct, images: next });
                  }}
                  className="min-h-[38px] border border-[#E5E7E4] px-2 text-xs bg-white"
                >
                  <option value="cutout">Cutout</option>
                  <option value="front">Front</option>
                  <option value="back">Back</option>
                  <option value="detail">Detail</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      images: editingProduct.images.filter((_, idx) => idx !== i),
                    })
                  }
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#B91C1C]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setEditingProduct({
                  ...editingProduct,
                  images: [...editingProduct.images, { url: '', alt: editingProduct.name, role: 'front' }],
                })
              }
              className="text-xs font-semibold text-[#008F5A] hover:underline"
            >
              + Add Image URL Row
            </button>
          </div>

          {/* Variants */}
          <div className="space-y-3 border-t border-[#E5E7E4] pt-4">
            <p className="font-label text-[10px]">Variants & Stock</p>
            {editingProduct.variants.map((v, i) => (
              <div key={i} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
                <input
                  value={v.sku}
                  onChange={(e) => {
                    const next = [...editingProduct.variants];
                    next[i] = { ...next[i], sku: e.target.value };
                    setEditingProduct({ ...editingProduct, variants: next });
                  }}
                  placeholder="SKU"
                  className="min-h-[38px] border border-[#E5E7E4] px-2 text-xs font-mono"
                />
                <input
                  value={v.size}
                  onChange={(e) => {
                    const next = [...editingProduct.variants];
                    next[i] = { ...next[i], size: e.target.value };
                    setEditingProduct({ ...editingProduct, variants: next });
                  }}
                  placeholder="Size"
                  className="min-h-[38px] border border-[#E5E7E4] px-2 text-xs"
                />
                <input
                  value={v.color}
                  onChange={(e) => {
                    const next = [...editingProduct.variants];
                    next[i] = { ...next[i], color: e.target.value };
                    setEditingProduct({ ...editingProduct, variants: next });
                  }}
                  placeholder="Color"
                  className="min-h-[38px] border border-[#E5E7E4] px-2 text-xs"
                />
                <input
                  type="color"
                  value={v.colorHex}
                  onChange={(e) => {
                    const next = [...editingProduct.variants];
                    next[i] = { ...next[i], colorHex: e.target.value };
                    setEditingProduct({ ...editingProduct, variants: next });
                  }}
                  className="h-[38px] w-full border border-[#E5E7E4]"
                />
                <input
                  type="number"
                  min={0}
                  value={v.stock}
                  onChange={(e) => {
                    const next = [...editingProduct.variants];
                    next[i] = { ...next[i], stock: Math.max(0, Number(e.target.value)) };
                    setEditingProduct({ ...editingProduct, variants: next });
                  }}
                  placeholder="Stock"
                  className="min-h-[38px] border border-[#E5E7E4] px-2 text-xs tabular-nums"
                />
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      variants: editingProduct.variants.filter((_, idx) => idx !== i),
                    })
                  }
                  className="min-h-[38px] border border-[#E5E7E4] text-xs text-[#B91C1C]"
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setEditingProduct({
                  ...editingProduct,
                  variants: [
                    ...editingProduct.variants,
                    { sku: `EMX-${Date.now().toString().slice(-4)}`, size: 'XL', color: 'Black', colorHex: '#101211', stock: 5 } as ProductVariant,
                  ],
                })
              }
              className="text-xs font-semibold text-[#008F5A] hover:underline"
            >
              + Add Variant Row
            </button>
          </div>

          <button
            type="submit"
            className="min-h-[48px] px-8 bg-[#008F5A] text-white font-nav-wide text-xs uppercase hover:bg-[#007549]"
          >
            Save Product
          </button>
        </form>
      )}

      {/* CATEGORIES */}
      {sub === 'categories' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!catName.trim()) return;
              await saveCategory({
                id: makeSafeId('cat'),
                slug: sanitizeSlug(catName),
                name: catName.trim(),
                sortOrder: categories.length + 1,
                active: true,
              });
              setCatName('');
              await onRefresh();
              showToast('Category added');
            }}
            className="flex gap-2 bg-white border border-[#E5E7E4] p-4"
          >
            <input
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="New category name (e.g., Football Boots, Bags)"
              className="flex-1 min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <button
              type="submit"
              className="min-h-[42px] px-5 bg-[#008F5A] text-white font-nav-wide text-xs uppercase"
            >
              Add
            </button>
          </form>

          <div className="bg-white border border-[#E5E7E4] divide-y divide-[#E5E7E4]">
            {categories.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-[#101211]/55 font-mono">/{c.slug}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCategoryDoc(c.id);
                    await onRefresh();
                    showToast('Category removed');
                  }}
                  className="text-xs text-[#B91C1C] hover:underline"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COLLECTIONS */}
      {sub === 'collections' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!colName.trim()) return;
              await saveCollection({
                id: makeSafeId('col'),
                slug: sanitizeSlug(colName),
                name: colName.trim(),
                season: colSeason.trim(),
                featured: true,
                sortOrder: collections.length + 1,
              });
              setColName('');
              setColSeason('');
              await onRefresh();
              showToast('Collection added');
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-white border border-[#E5E7E4] p-4"
          >
            <input
              value={colName}
              onChange={(e) => setColName(e.target.value)}
              placeholder="Collection name"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              value={colSeason}
              onChange={(e) => setColSeason(e.target.value)}
              placeholder="Season (e.g., 2027)"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <button
              type="submit"
              className="min-h-[42px] px-5 bg-[#008F5A] text-white font-nav-wide text-xs uppercase"
            >
              Add Collection
            </button>
          </form>

          <div className="bg-white border border-[#E5E7E4] divide-y divide-[#E5E7E4]">
            {collections.map((col) => (
              <div key={col.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold">{col.name}</p>
                  <p className="text-xs text-[#101211]/55">{col.season || 'Core'} · /{col.slug}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCollectionDoc(col.id);
                    await onRefresh();
                    showToast('Collection removed');
                  }}
                  className="text-xs text-[#B91C1C] hover:underline"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MATCHDAY LOOKS */}
      {sub === 'looks' && !editingLook && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={startNewLook}
              className="min-h-[44px] px-5 bg-[#008F5A] text-white font-nav-wide text-xs uppercase flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add Matchday Look
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {looks.map((look) => (
              <div key={look.id} className="bg-white border border-[#E5E7E4] p-4 flex gap-4">
                <div className="w-20 h-24 bg-[#F7F7F4] border border-[#E5E7E4] shrink-0 overflow-hidden">
                  <SafeImage src={look.modelFrontImage} alt={look.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="font-semibold">{look.title}</p>
                  <p className="text-xs text-[#101211]/60">{look.subtitle}</p>
                  <p className="text-xs text-[#008F5A]">
                    {look.productIds.length} products · Bundle discount: {look.bundleDiscountPercent}%
                  </p>
                  <div className="pt-2 flex gap-4 text-xs">
                    <button type="button" onClick={() => setEditingLook(look)} className="font-semibold hover:underline">
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteLookDoc(look.id);
                        await onRefresh();
                        showToast('Look removed');
                      }}
                      className="text-[#B91C1C] hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === 'looks' && editingLook && (
        <form onSubmit={handleSaveLook} className="bg-white border border-[#E5E7E4] p-6 space-y-4">
          <div className="flex justify-between items-center border-b border-[#E5E7E4] pb-3">
            <h2 className="font-display-condensed text-2xl uppercase">Edit Matchday Look</h2>
            <button type="button" onClick={() => setEditingLook(null)} className="text-xs underline">
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              value={editingLook.title}
              onChange={(e) => setEditingLook({ ...editingLook, title: e.target.value })}
              placeholder="Look Title"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              value={editingLook.subtitle || ''}
              onChange={(e) => setEditingLook({ ...editingLook, subtitle: e.target.value })}
              placeholder="Subtitle"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              required
              value={editingLook.modelFrontImage}
              onChange={(e) => setEditingLook({ ...editingLook, modelFrontImage: e.target.value })}
              placeholder="Model Front Image URL"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <input
              value={editingLook.modelBackImage || ''}
              onChange={(e) => setEditingLook({ ...editingLook, modelBackImage: e.target.value })}
              placeholder="Model Back Image URL (optional)"
              className="min-h-[42px] border border-[#E5E7E4] px-3 text-sm"
            />
            <label className="block space-y-1">
              <span className="font-label text-[10px]">Bundle Discount (%)</span>
              <input
                type="number"
                min={0}
                max={50}
                value={editingLook.bundleDiscountPercent}
                onChange={(e) =>
                  setEditingLook({
                    ...editingLook,
                    bundleDiscountPercent: Math.min(50, Math.max(0, Number(e.target.value))),
                  })
                }
                className="w-full min-h-[42px] border border-[#E5E7E4] px-3 text-sm tabular-nums"
              />
            </label>
          </div>
          <div className="space-y-2">
            <p className="font-label text-[10px]">Linked Products</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {products.map((p) => {
                const checked = editingLook.productIds.includes(p.id);
                return (
                  <label key={p.id} className="flex items-center gap-2 text-sm border border-[#E5E7E4] p-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? editingLook.productIds.filter((id) => id !== p.id)
                          : [...editingLook.productIds, p.id];
                        setEditingLook({ ...editingLook, productIds: next });
                      }}
                      className="accent-[#008F5A]"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[46px] px-7 bg-[#008F5A] text-white font-nav-wide text-xs uppercase"
          >
            Save Look
          </button>
        </form>
      )}
    </div>
  );
};
