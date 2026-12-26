'use client';

import { useState } from 'react';

interface Cat {
  id: number;
  name: string;
  nameAlt: string | null;
  sortOrder: number;
  isActive: boolean;
  availableFrom: string | null;
  availableTo: string | null;
  itemsCount: number;
}

export function CategoriesClient({ initialCategories }: { initialCategories: Cat[] }) {
  const [categories, setCategories] = useState<Cat[]>(initialCategories);
  const [name, setName] = useState('');
  const [nameAlt, setNameAlt] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const refresh = async () => {
    const res = await fetch('/api/categories');
    const data = await res.json();
    if (data.ok) {
      setCategories(
        data.categories.map((c: Cat & { _count?: { items: number } }) => ({
          ...c,
          itemsCount: c._count?.items ?? c.itemsCount ?? 0,
        }))
      );
    }
  };

  const resetForm = () => {
    setName('');
    setNameAlt('');
    setFrom('');
    setTo('');
    setEditingId(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const url = editingId ? `/api/categories/${editingId}` : '/api/categories';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        nameAlt: nameAlt || null,
        availableFrom: from || null,
        availableTo: to || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not save category.');
      return;
    }
    setMsg(editingId ? 'Category updated.' : 'Category created.');
    resetForm();
    await refresh();
  };

  const toggleActive = async (cat: Cat) => {
    await fetch(`/api/categories/${cat.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    await refresh();
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this category and all items inside it?')) return;
    await fetch(`/api/categories/${id}`, { method: 'DELETE' });
    await refresh();
  };

  const move = async (idx: number, dir: -1 | 1) => {
    const next = [...categories];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setCategories(next);
    await fetch('/api/categories/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order: next.map((c) => c.id) }),
    });
  };

  return (
    <div className="settings-form">
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{editingId ? 'Edit Category' : 'Add Category'}</h2>
        {err && <div className="alert alert-error" style={{ marginBottom: '0.75rem' }}>{err}</div>}
        {msg && <div className="alert alert-success" style={{ marginBottom: '0.75rem' }}>{msg}</div>}
        <form onSubmit={submit} className="form-stack">
          <div className="form-grid-2">
            <div className="form-group">
              <label>Category Name</label>
              <input className="form-control" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Starters" />
            </div>
            <div className="form-group">
              <label>Alternate Language Name (Optional)</label>
              <input className="form-control" value={nameAlt} onChange={(e) => setNameAlt(e.target.value)} placeholder="e.g. शुरुआती व्यंजन" />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label>Available From (Optional)</label>
              <input type="time" className="form-control" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Available To (Optional)</label>
              <input type="time" className="form-control" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          <div className="head-actions">
            <button type="submit" className="btn btn-primary btn-sm">{editingId ? 'Save Changes' : '+ Add Category'}</button>
            {editingId && (
              <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>Cancel</button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Categories ({categories.length})</h2>
        {categories.length === 0 ? (
          <p className="muted-text">No categories yet. Add your first one above.</p>
        ) : (
          <ul className="sortable-list">
            {categories.map((cat, idx) => (
              <li key={cat.id} className="sortable-item">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <button type="button" className="btn btn-outline btn-sm" style={{ minHeight: 28, padding: '0 8px' }} disabled={idx === 0} onClick={() => move(idx, -1)}>↑</button>
                  <button type="button" className="btn btn-outline btn-sm" style={{ minHeight: 28, padding: '0 8px' }} disabled={idx === categories.length - 1} onClick={() => move(idx, 1)}>↓</button>
                </div>
                <div className="sortable-item-body">
                  <div className="sortable-title">
                    <strong>{cat.name}</strong>
                    {cat.nameAlt && <span className="muted-text">({cat.nameAlt})</span>}
                    <span className="soon-tag">{cat.itemsCount} items</span>
                  </div>
                  {(cat.availableFrom || cat.availableTo) && (
                    <span className="muted-text" style={{ fontSize: '0.8rem' }}>
                      Visible: {cat.availableFrom || '00:00'} – {cat.availableTo || '23:59'}
                    </span>
                  )}
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className={`toggle-chip ${cat.isActive ? 'is-active' : 'is-hidden'}`}
                    onClick={() => toggleActive(cat)}
                  >
                    {cat.isActive ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setEditingId(cat.id);
                      setName(cat.name);
                      setNameAlt(cat.nameAlt || '');
                      setFrom(cat.availableFrom || '');
                      setTo(cat.availableTo || '');
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => remove(cat.id)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
