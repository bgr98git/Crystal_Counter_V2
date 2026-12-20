import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Product, UnitType } from '../types/models';
import { ALLOWED_UNITS } from '../lib/validation';
import { FIXED_GST_RATE, formatINRFull } from '../lib/gst';

interface ProductsViewProps {
  products: Product[];
  onAdd: (input: {
    name: string;
    aliases: string;
    unit: UnitType;
    price: number;
    stock: number;
    category: string;
    gstRate: number;
    hsnCode: string;
  }) => Promise<void>;
  onUpdate: (
    productId: string,
    input: {
      name: string;
      aliases: string;
      unit: UnitType;
      price: number;
      stock: number;
      category: string;
      gstRate: number;
      hsnCode: string;
    },
  ) => Promise<void>;
  onDelete: (productId: string) => Promise<void>;
  onLoadSamples: () => Promise<void>;
  seeding: boolean;
  prefillProduct?: {
    name: string;
    aliases?: string;
    unit?: UnitType | null;
  } | null;
  onClearPrefill?: () => void;
}

const LOW_STOCK_THRESHOLD = 10;

export function ProductsView({
  products,
  onAdd,
  onUpdate,
  onDelete,
  onLoadSamples,
  seeding,
  prefillProduct,
  onClearPrefill,
}: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [name, setName] = useState('');
  const [aliases, setAliases] = useState('');
  const [unit, setUnit] = useState<UnitType>('kg');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('50');
  const [category, setCategory] = useState('Grains & Staples');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!prefillProduct) return;
    setEditingId(null);
    setName(prefillProduct.name);
    setAliases(prefillProduct.aliases ?? '');
    setUnit(
      prefillProduct.unit && ALLOWED_UNITS.includes(prefillProduct.unit)
        ? prefillProduct.unit
        : 'kg',
    );
    setPrice('');
    setStock('50');
    setCategory('General');
    setError(null);
    setFormOpen(true);
    onClearPrefill?.();
  }, [prefillProduct, onClearPrefill]);

  const categories = useMemo(() => {
    const set = new Set<string>(products.map((p) => p.category || 'General'));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= LOW_STOCK_THRESHOLD).length,
    [products],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.normalizedName.includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [products, search, categoryFilter]);

  const openNewForm = () => {
    setEditingId(null);
    setName('');
    setAliases('');
    setUnit('kg');
    setPrice('');
    setStock('50');
    setCategory('Grains & Staples');
    setError(null);
    setFormOpen(true);
  };

  const openEditForm = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setAliases(p.aliases.join(', '));
    setUnit(p.unit);
    setPrice(String(p.price));
    setStock(String(p.stock));
    setCategory(p.category);
    setError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    const numStock = Number(stock);

    if (!name.trim()) {
      setError('Product name is required.');
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice < 0) {
      setError('Enter a valid non-negative price.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        aliases,
        unit,
        price: numPrice,
        stock: Number.isFinite(numStock) && numStock >= 0 ? numStock : 0,
        category: category.trim() || 'General',
        gstRate: FIXED_GST_RATE,
        hsnCode: '',
      };
      if (editingId) {
        await onUpdate(editingId, payload);
      } else {
        await onAdd(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="paper-card rounded-2xl p-6 text-[#241710] page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b paper-rule">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2b180d]">
            Product Catalog
          </h1>
          <p className="text-xs text-[#665142] mt-0.5">
            {products.length} items · Official GST-inclusive rates (fixed 5% GST) &amp; Hindi/Gujarati aliases
            {lowStockCount > 0 ? ` · ${lowStockCount} low-stock alerts` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void onLoadSamples()}
            className="px-4 py-2 rounded-xl bg-[#f6e7c5] border border-[#c9973e] text-[#2b180d] text-xs font-semibold hover:bg-[#ebd7a7] disabled:opacity-60 whitespace-nowrap"
          >
            {seeding ? 'Loading...' : 'Load 28 Grocery Items'}
          </button>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218] whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#e6ba62]" />
            Add Product
          </button>
        </div>
      </div>

      {/* Add / Edit Form */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="my-5 p-5 rounded-xl bg-[#f2e8d4] border border-[#c9973e]/50 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#6e1c24]">
              {editingId ? 'Edit Product' : 'New Product'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-[#665142] hover:text-[#241710]"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && <p className="text-xs text-[#991b1b] bg-[#fee2e2] p-2.5 rounded-lg">{error}</p>}

          <div className="grid sm:grid-cols-4 gap-3.5">
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Product Name *</span>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Basmati Rice"
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Price (₹) *</span>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="85"
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono tabular"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Unit</span>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as UnitType)}
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm"
              >
                {ALLOWED_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid sm:grid-cols-4 gap-3.5 items-end">
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#665142] block mb-1">
                Hindi / Gujarati Voice Aliases (comma separated, max 10)
              </span>
              <input
                type="text"
                value={aliases}
                onChange={(e) => setAliases(e.target.value)}
                placeholder="rice, chawal, chokha, ચોખા, चावल"
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Category</span>
              <input
                type="text"
                maxLength={40}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#665142] block mb-1">Stock Qty</span>
              <input
                type="number"
                min="0"
                step="0.25"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono tabular"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg bg-white border paper-rule text-sm text-[#665142]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532d] disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      )}

      {/* Search, Category Filter & View Toggle */}
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[#8c7b6d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or alias..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border paper-rule text-sm"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border paper-rule text-sm"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-xl bg-[#f2e8d4] p-1 border paper-rule">
          {(['table', 'cards'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                viewMode === m ? 'bg-[#2b180d] text-[#e6ba62]' : 'text-[#665142]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#665142]">
          No products found. Add a product or click &ldquo;Load 28 Grocery Items&rdquo; above.
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const isLow = p.stock <= LOW_STOCK_THRESHOLD;
            return (
              <article
                key={p.id}
                className="p-4 rounded-xl bg-white border paper-rule hover:border-[#c9973e] transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-[#241710]">{p.name}</h3>
                    <span className="font-mono text-sm font-bold text-[#6e1c24] shrink-0">
                      {formatINRFull(p.price)}/{p.unit}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#665142] mt-1">{p.category}</p>
                  {p.aliases.length > 0 && (
                    <p className="text-[11px] text-[#8c7b6d] mt-1 truncate">
                      {p.aliases.join(', ')}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#efe6d6]">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      isLow ? 'text-[#b91c1c]' : 'text-[#166534]'
                    }`}
                  >
                    {isLow && <AlertTriangle className="w-3.5 h-3.5" />}
                    {p.stock} {p.unit} {isLow ? 'Low Stock' : 'in stock'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(p)}
                      className="p-1.5 text-[#665142] hover:text-[#241710]"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(p.id)}
                      className="p-1.5 text-[#665142] hover:text-[#b91c1c]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-[#6e1c24] bg-[#f6e7c5]/70 border-b paper-rule">
                <th className="py-2.5 pl-3 pr-3">Product</th>
                <th className="py-2.5 px-2">Aliases</th>
                <th className="py-2.5 px-2 text-right">Stock</th>
                <th className="py-2.5 px-2 text-right">Rate</th>
                <th className="py-2.5 pr-3 pl-2 text-right w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6d9c2]">
              {filtered.map((p) => {
                const isLow = p.stock <= LOW_STOCK_THRESHOLD;
                return (
                  <tr key={p.id} className="hover:bg-[#f6e7c5]/30 transition-colors">
                    <td className="py-3 pl-3 pr-3">
                      <p className="font-medium text-[#241710]">{p.name}</p>
                      <p className="text-[11px] text-[#665142]">{p.category}</p>
                    </td>
                    <td className="py-3 px-2 text-xs text-[#665142] max-w-[240px] truncate">
                      {p.aliases.length > 0 ? p.aliases.join(', ') : '—'}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-xs font-semibold ${
                          isLow ? 'text-[#b91c1c]' : 'text-[#241710]'
                        }`}
                      >
                        {isLow && <AlertTriangle className="w-3.5 h-3.5" />}
                        {p.stock} {p.unit}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular font-bold text-[#6e1c24] whitespace-nowrap">
                      {formatINRFull(p.price)} / {p.unit}
                    </td>
                    <td className="py-3 pr-3 pl-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditForm(p)}
                        className="p-1.5 text-[#665142] hover:text-[#241710]"
                        title="Edit product"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDelete(p.id)}
                        className="p-1.5 text-[#665142] hover:text-[#b91c1c]"
                        title="Delete product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
