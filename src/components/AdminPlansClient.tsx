'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface PlanItem {
  id: number;
  name: string;
  slug: string;
  priceMonthly: number;
  priceYearly: number;
  limits: { items: number; categories: number; tables: number };
  features: {
    variants_addons?: boolean;
    whatsapp_order?: boolean;
    analytics?: string;
    multi_language?: boolean;
    remove_branding?: boolean;
    custom_domain?: boolean;
  };
  isActive: boolean;
  sortOrder: number;
}

export function AdminPlansClient({ plans }: { plans: PlanItem[] }) {
  const router = useRouter();
  const [form, setForm] = useState({
    id: undefined as number | undefined,
    name: '',
    slug: '',
    priceMonthly: 0,
    priceYearly: 0,
    limitItems: 50,
    limitCategories: 10,
    limitTables: 5,
    featVariantsAddons: true,
    featWhatsappOrder: true,
    featAnalytics: 'basic' as 'basic' | 'advanced',
    featMultiLanguage: false,
    featRemoveBranding: false,
    featCustomDomain: false,
    isActive: true,
    sortOrder: 0,
  });
  const [msg, setMsg] = useState('');

  const edit = (p: PlanItem) => {
    setForm({
      id: p.id,
      name: p.name,
      slug: p.slug,
      priceMonthly: p.priceMonthly,
      priceYearly: p.priceYearly,
      limitItems: p.limits.items,
      limitCategories: p.limits.categories,
      limitTables: p.limits.tables,
      featVariantsAddons: Boolean(p.features.variants_addons),
      featWhatsappOrder: p.features.whatsapp_order !== false,
      featAnalytics: p.features.analytics === 'advanced' ? 'advanced' : 'basic',
      featMultiLanguage: Boolean(p.features.multi_language),
      featRemoveBranding: Boolean(p.features.remove_branding),
      featCustomDomain: Boolean(p.features.custom_domain),
      isActive: p.isActive,
      sortOrder: p.sortOrder,
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    const res = await fetch('/api/admin/plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setMsg('Plan saved!');
      setForm((f) => ({ ...f, id: undefined, name: '', slug: '' }));
      router.refresh();
    }
  };

  return (
    <div className="settings-form">
      {msg && <div className="alert alert-success">{msg}</div>}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{form.id ? `Edit Plan: ${form.name}` : 'Create / Edit Plan'}</h2>
        <form onSubmit={save} className="form-stack">
          <div className="form-grid-3">
            <div className="form-group"><label>Name</label><input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="form-group"><label>Slug</label><input className="form-control" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required /></div>
            <div className="form-group"><label>Sort Order</label><input type="number" className="form-control" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} /></div>
          </div>
          <div className="form-grid-2">
            <div className="form-group"><label>Monthly Price (₹)</label><input type="number" className="form-control" value={form.priceMonthly} onChange={(e) => setForm({ ...form, priceMonthly: Number(e.target.value) })} /></div>
            <div className="form-group"><label>Yearly Price (₹)</label><input type="number" className="form-control" value={form.priceYearly} onChange={(e) => setForm({ ...form, priceYearly: Number(e.target.value) })} /></div>
          </div>
          <div className="form-grid-3">
            <div className="form-group"><label>Items Limit (-1 = unlim)</label><input type="number" className="form-control" value={form.limitItems} onChange={(e) => setForm({ ...form, limitItems: Number(e.target.value) })} /></div>
            <div className="form-group"><label>Categories Limit</label><input type="number" className="form-control" value={form.limitCategories} onChange={(e) => setForm({ ...form, limitCategories: Number(e.target.value) })} /></div>
            <div className="form-group"><label>Tables Limit</label><input type="number" className="form-control" value={form.limitTables} onChange={(e) => setForm({ ...form, limitTables: Number(e.target.value) })} /></div>
          </div>
          <div className="chips-wrap">
            <label className="chip-checkbox"><input type="checkbox" checked={form.featVariantsAddons} onChange={(e) => setForm({ ...form, featVariantsAddons: e.target.checked })} /> Variants &amp; Add-ons</label>
            <label className="chip-checkbox"><input type="checkbox" checked={form.featMultiLanguage} onChange={(e) => setForm({ ...form, featMultiLanguage: e.target.checked })} /> Multi-language</label>
            <label className="chip-checkbox"><input type="checkbox" checked={form.featRemoveBranding} onChange={(e) => setForm({ ...form, featRemoveBranding: e.target.checked })} /> Remove Branding</label>
            <label className="chip-checkbox"><input type="checkbox" checked={form.featCustomDomain} onChange={(e) => setForm({ ...form, featCustomDomain: e.target.checked })} /> Custom Domain</label>
            <label className="chip-checkbox"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
          </div>
          <div><button type="submit" className="btn btn-primary btn-sm">Save Plan</button></div>
        </form>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Monthly</th><th>Yearly</th><th>Limits</th><th></th></tr></thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong> ({p.slug})</td>
                  <td>₹{p.priceMonthly}</td>
                  <td>₹{p.priceYearly}</td>
                  <td>{p.limits.items}/{p.limits.categories}/{p.limits.tables}</td>
                  <td><button type="button" className="btn btn-outline btn-sm" onClick={() => edit(p)}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
