'use client';

import { useState } from 'react';

interface Variant {
  label: string;
  price: number;
}
interface ItemRow {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  nameAlt: string | null;
  description: string | null;
  descriptionAlt: string | null;
  price: number;
  image: string | null;
  foodType: 'veg' | 'nonveg' | 'egg';
  spiceLevel: 'none' | 'mild' | 'medium' | 'hot';
  tags: string[];
  isActive: boolean;
  isSoldout: boolean;
  variants: Variant[];
  addonGroupIds: number[];
}

const TAG_OPTIONS = ['Bestseller', 'Chef Special', 'New', 'Gluten-Free', 'Jain'];

export function ItemsClient({
  initialItems,
  categories,
  addonGroups,
  currencySymbol,
}: {
  initialItems: ItemRow[];
  categories: Array<{ id: number; name: string }>;
  addonGroups: Array<{ id: number; name: string }>;
  currencySymbol: string;
}) {
  const [items, setItems] = useState<ItemRow[]>(initialItems);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<number>(0);
  const [editing, setEditing] = useState<Partial<ItemRow> | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState(false);

  const refresh = async () => {
    const res = await fetch('/api/items');
    const data = await res.json();
    if (data.ok) {
      setItems(
        data.items.map((i: ItemRow & { category?: { name: string }; tagsJson?: string[] }) => ({
          ...i,
          categoryName: i.category?.name || '',
          tags: Array.isArray(i.tagsJson) ? i.tagsJson : i.tags || [],
        }))
      );
    }
  };

  const openNew = () => {
    setErr('');
    setMsg('');
    setEditing({
      categoryId: categories[0]?.id || 0,
      name: '',
      nameAlt: '',
      description: '',
      descriptionAlt: '',
      price: 0,
      image: '',
      foodType: 'veg',
      spiceLevel: 'none',
      tags: [],
      isActive: true,
      isSoldout: false,
      variants: [],
      addonGroupIds: [],
    });
  };

  const uploadImage = async (file: File) => {
    setUploading(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'items');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Upload failed.');
        return;
      }
      setEditing((prev) => (prev ? { ...prev, image: data.url } : prev));
    } finally {
      setUploading(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setErr('');
    setMsg('');
    const url = editing.id ? `/api/items/${editing.id}` : '/api/items';
    const res = await fetch(url, {
      method: editing.id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId: Number(editing.categoryId),
        name: editing.name,
        nameAlt: editing.nameAlt || null,
        description: editing.description || null,
        descriptionAlt: editing.descriptionAlt || null,
        price: Number(editing.price || 0),
        image: editing.image || null,
        foodType: editing.foodType || 'veg',
        spiceLevel: editing.spiceLevel || 'none',
        tags: editing.tags || [],
        isActive: editing.isActive ?? true,
        isSoldout: editing.isSoldout ?? false,
        variants: (editing.variants || []).filter((v) => v.label.trim() !== ''),
        addonGroupIds: editing.addonGroupIds || [],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not save item.');
      return;
    }
    setMsg(editing.id ? 'Item updated.' : 'Item created.');
    setEditing(null);
    await refresh();
  };

  const toggleField = async (item: ItemRow, field: 'isActive' | 'isSoldout') => {
    await fetch(`/api/items/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: !item[field] }),
    });
    await refresh();
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this item?')) return;
    await fetch(`/api/items/${id}`, { method: 'DELETE' });
    await refresh();
  };

  const filtered = items.filter((i) => {
    if (catFilter && i.categoryId !== catFilter) return false;
    if (search && !i.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Menu Items ({items.length})</h1>
          <p className="muted-text">Add dishes, photos, variants, add-ons, and toggle availability.</p>
        </div>
        <div className="head-actions">
          <a href="/api/items/export" className="btn btn-outline btn-sm">Export CSV</a>
          <button type="button" className="btn btn-primary btn-sm" disabled={categories.length === 0} onClick={openNew}>
            + New Item
          </button>
        </div>
      </div>

      {categories.length === 0 && (
        <div className="alert alert-warning">Please create a category first before adding menu items.</div>
      )}
      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      {editing && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{editing.id ? 'Edit Menu Item' : 'Add Menu Item'}</h2>
          <form onSubmit={save} className="form-stack">
            <div className="form-grid-3">
              <div className="form-group">
                <label>Category</label>
                <select
                  className="form-control"
                  value={editing.categoryId || ''}
                  onChange={(e) => setEditing({ ...editing, categoryId: Number(e.target.value) })}
                  required
                >
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Dish Name</label>
                <input className="form-control" value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Base Price ({currencySymbol})</label>
                <input type="number" min={0} step="0.01" className="form-control" value={editing.price ?? 0} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} required />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label>Description</label>
                <textarea className="form-control" rows={2} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Alt Language Name (Optional)</label>
                <input className="form-control" value={editing.nameAlt || ''} onChange={(e) => setEditing({ ...editing, nameAlt: e.target.value })} />
              </div>
            </div>

            <div className="form-grid-3">
              <div className="form-group">
                <label>Food Type</label>
                <select className="form-control" value={editing.foodType || 'veg'} onChange={(e) => setEditing({ ...editing, foodType: e.target.value as ItemRow['foodType'] })}>
                  <option value="veg">Veg</option>
                  <option value="nonveg">Non-Veg</option>
                  <option value="egg">Egg</option>
                </select>
              </div>
              <div className="form-group">
                <label>Spice Level</label>
                <select className="form-control" value={editing.spiceLevel || 'none'} onChange={(e) => setEditing({ ...editing, spiceLevel: e.target.value as ItemRow['spiceLevel'] })}>
                  <option value="none">None</option>
                  <option value="mild">Mild</option>
                  <option value="medium">Medium</option>
                  <option value="hot">Hot</option>
                </select>
              </div>
              <div className="form-group">
                <label>Image Upload (S3 / Inline)</label>
                <input type="file" accept="image/*" className="form-control file-input" onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0])} />
                {uploading && <span className="muted-text">Uploading...</span>}
              </div>
            </div>

            <div className="form-group">
              <label>Or Paste Image URL</label>
              <input className="form-control" placeholder="https://..." value={editing.image || ''} onChange={(e) => setEditing({ ...editing, image: e.target.value })} />
              {editing.image && <img src={editing.image} alt="Preview" className="preview-thumb" style={{ marginTop: 6 }} />}
            </div>

            <div className="form-group">
              <label>Tags</label>
              <div className="chips-wrap">
                {TAG_OPTIONS.map((tag) => {
                  const checked = (editing.tags || []).includes(tag);
                  return (
                    <label key={tag} className="chip-checkbox">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setEditing({
                            ...editing,
                            tags: checked ? (editing.tags || []).filter((t) => t !== tag) : [...(editing.tags || []), tag],
                          })
                        }
                      />
                      <span>{tag}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label>Variants (e.g. Half / Full)</label>
              {(editing.variants || []).map((v, idx) => (
                <div key={idx} className="inline-pair-row" style={{ marginBottom: '0.4rem' }}>
                  <input
                    className="form-control"
                    placeholder="Label (Half)"
                    value={v.label}
                    onChange={(e) => {
                      const next = [...(editing.variants || [])];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setEditing({ ...editing, variants: next });
                    }}
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className="form-control price-input"
                    value={v.price}
                    onChange={(e) => {
                      const next = [...(editing.variants || [])];
                      next[idx] = { ...next[idx], price: Number(e.target.value) };
                      setEditing({ ...editing, variants: next });
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    onClick={() => setEditing({ ...editing, variants: (editing.variants || []).filter((_, i) => i !== idx) })}
                  >
                    ×
                  </button>
                </div>
              ))}
              <div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setEditing({ ...editing, variants: [...(editing.variants || []), { label: '', price: 0 }] })}
                >
                  + Add Variant
                </button>
              </div>
            </div>

            {addonGroups.length > 0 && (
              <div className="form-group">
                <label>Link Add-on Groups</label>
                <div className="chips-wrap">
                  {addonGroups.map((g) => {
                    const checked = (editing.addonGroupIds || []).includes(g.id);
                    return (
                      <label key={g.id} className="chip-checkbox">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEditing({
                              ...editing,
                              addonGroupIds: checked
                                ? (editing.addonGroupIds || []).filter((id) => id !== g.id)
                                : [...(editing.addonGroupIds || []), g.id],
                            })
                          }
                        />
                        <span>{g.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="head-actions">
              <button type="submit" className="btn btn-primary btn-sm">Save Item</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="form-grid-2" style={{ marginBottom: '1rem' }}>
          <input className="form-control" placeholder="Search items..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="form-control" value={catFilter} onChange={(e) => setCatFilter(Number(e.target.value))}>
            <option value={0}>All Categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div className="items-list">
          {filtered.length === 0 ? (
            <p className="muted-text">No items found.</p>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className="card item-row" style={{ boxShadow: 'none' }}>
                <div className="item-row-left">
                  {item.image ? (
                    <img src={item.image} alt={item.name} className="item-thumb" />
                  ) : (
                    <div className="item-thumb item-thumb-placeholder">🍽️</div>
                  )}
                  <div className="item-row-meta">
                    <div className="item-title-line">
                      <span className={`food-dot food-${item.foodType}`} />
                      <strong>{item.name}</strong>
                      <span className="item-price">{currencySymbol}{item.price}</span>
                    </div>
                    <span className="muted-text" style={{ fontSize: '0.82rem' }}>{item.categoryName}</span>
                  </div>
                </div>
                <div className="item-row-actions">
                  <button
                    type="button"
                    className={`toggle-chip ${item.isSoldout ? 'is-soldout' : 'is-active'}`}
                    onClick={() => toggleField(item, 'isSoldout')}
                  >
                    {item.isSoldout ? 'Sold Out' : 'In Stock'}
                  </button>
                  <button
                    type="button"
                    className={`toggle-chip ${item.isActive ? 'is-active' : 'is-hidden'}`}
                    onClick={() => toggleField(item, 'isActive')}
                  >
                    {item.isActive ? 'Visible' : 'Hidden'}
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(item)}>Edit</button>
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => remove(item.id)}>Delete</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
