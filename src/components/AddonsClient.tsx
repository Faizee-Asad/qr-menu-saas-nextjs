'use client';

import { useState } from 'react';

interface Addon {
  id?: number;
  name: string;
  price: number;
}
interface Group {
  id: number;
  name: string;
  minSelect: number;
  maxSelect: number;
  addons: Addon[];
}

export function AddonsClient({ initialGroups }: { initialGroups: Group[] }) {
  const [groups, setGroups] = useState<Group[]>(initialGroups);
  const [name, setName] = useState('');
  const [minSelect, setMinSelect] = useState(0);
  const [maxSelect, setMaxSelect] = useState(2);
  const [addons, setAddons] = useState<Addon[]>([{ name: '', price: 0 }]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const refresh = async () => {
    const res = await fetch('/api/addons');
    const data = await res.json();
    if (data.ok) setGroups(data.groups);
  };

  const reset = () => {
    setName('');
    setMinSelect(0);
    setMaxSelect(2);
    setAddons([{ name: '', price: 0 }]);
    setEditingId(null);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const validAddons = addons.filter((a) => a.name.trim() !== '');
    const res = await fetch(editingId ? `/api/addons/${editingId}` : '/api/addons', {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, minSelect, maxSelect, addons: validAddons }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not save add-on group.');
      return;
    }
    setMsg(editingId ? 'Add-on group updated.' : 'Add-on group created.');
    reset();
    await refresh();
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this add-on group?')) return;
    await fetch(`/api/addons/${id}`, { method: 'DELETE' });
    await refresh();
  };

  return (
    <div className="settings-form">
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{editingId ? 'Edit Add-on Group' : 'New Add-on Group'}</h2>
        {err && <div className="alert alert-error" style={{ marginBottom: '0.75rem' }}>{err}</div>}
        {msg && <div className="alert alert-success" style={{ marginBottom: '0.75rem' }}>{msg}</div>}
        <form onSubmit={save} className="form-stack">
          <div className="form-grid-3">
            <div className="form-group">
              <label>Group Name</label>
              <input className="form-control" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Extra Toppings" />
            </div>
            <div className="form-group">
              <label>Min Select</label>
              <input type="number" min={0} className="form-control" value={minSelect} onChange={(e) => setMinSelect(Number(e.target.value))} />
            </div>
            <div className="form-group">
              <label>Max Select</label>
              <input type="number" min={1} className="form-control" value={maxSelect} onChange={(e) => setMaxSelect(Number(e.target.value))} />
            </div>
          </div>
          <div className="form-group">
            <label>Options</label>
            {addons.map((a, idx) => (
              <div key={idx} className="inline-pair-row" style={{ marginBottom: '0.4rem' }}>
                <input
                  className="form-control"
                  placeholder="Option name (e.g. Extra Cheese)"
                  value={a.name}
                  onChange={(e) => {
                    const next = [...addons];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setAddons(next);
                  }}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="form-control price-input"
                  placeholder="Price"
                  value={a.price}
                  onChange={(e) => {
                    const next = [...addons];
                    next[idx] = { ...next[idx], price: Number(e.target.value) };
                    setAddons(next);
                  }}
                />
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => setAddons((prev) => prev.filter((_, i) => i !== idx))}
                >
                  ×
                </button>
              </div>
            ))}
            <div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setAddons((p) => [...p, { name: '', price: 0 }])}>
                + Add Option
              </button>
            </div>
          </div>
          <div className="head-actions">
            <button type="submit" className="btn btn-primary btn-sm">{editingId ? 'Save Changes' : 'Create Group'}</button>
            {editingId && <button type="button" className="btn btn-outline btn-sm" onClick={reset}>Cancel</button>}
          </div>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Existing Groups ({groups.length})</h2>
        {groups.length === 0 ? (
          <p className="muted-text">No add-on groups yet.</p>
        ) : (
          <div className="items-list">
            {groups.map((g) => (
              <div key={g.id} className="mini-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <strong>{g.name}</strong> <span className="soon-tag">Pick {g.minSelect}–{g.maxSelect}</span>
                  <div className="muted-text" style={{ fontSize: '0.85rem', marginTop: 4 }}>
                    {g.addons.map((a) => `${a.name} (+₹${a.price})`).join(' · ') || 'No options'}
                  </div>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setEditingId(g.id);
                      setName(g.name);
                      setMinSelect(g.minSelect);
                      setMaxSelect(g.maxSelect);
                      setAddons(g.addons.length ? g.addons : [{ name: '', price: 0 }]);
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => remove(g.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
