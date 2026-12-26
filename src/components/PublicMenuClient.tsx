'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import '@/styles/menu.css';
import type { PublicMenuCategory, PublicMenuItem, PublicRestaurant } from '@/lib/demo-data';

interface CartLine {
  key: string;
  itemId: number;
  name: string;
  variantLabel: string | null;
  addons: Array<{ name: string; price: number }>;
  unitPrice: number;
  qty: number;
}

function fmtPrice(amount: number, symbol: string, pos: 'before' | 'after') {
  const num = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return pos === 'after' ? `${num}${symbol}` : `${symbol}${num}`;
}

export function PublicMenuClient({
  restaurant,
  categories,
  tableId = null,
  tableLabel = '',
  showLangSwitch = false,
  removeBranding = false,
}: {
  restaurant: PublicRestaurant;
  categories: PublicMenuCategory[];
  tableId?: number | null;
  tableLabel?: string;
  showLangSwitch?: boolean;
  removeBranding?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [useAltLang, setUseAltLang] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [waiterBusy, setWaiterBusy] = useState(false);

  const [activeItem, setActiveItem] = useState<PublicMenuItem | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);
  const [sheetQty, setSheetQty] = useState(1);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestNote, setGuestNote] = useState('');
  const [guestTable, setGuestTable] = useState(tableLabel);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (restaurant.id > 0) {
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId: restaurant.id, tableId, event: 'scan' }),
      }).catch(() => {});
    }
  }, [restaurant.id, tableId]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories
      .map((cat) => ({
        ...cat,
        items: cat.items.filter((item) => {
          if (vegOnly && item.foodType !== 'veg') return false;
          if (!q) return true;
          return (
            item.name.toLowerCase().includes(q) ||
            (item.nameAlt || '').toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q)
          );
        }),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, search, vegOnly]);

  const openItem = (item: PublicMenuItem) => {
    setActiveItem(item);
    setSelectedVariantIdx(0);
    setSelectedAddonIds([]);
    setSheetQty(1);
    if (restaurant.id > 0) {
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId: restaurant.id, tableId, itemId: item.id, event: 'item_view' }),
      }).catch(() => {});
    }
  };

  const toggleAddon = (addonId: number, groupId: number, maxSelect: number) => {
    const group = activeItem?.addonGroups.find((g) => g.id === groupId);
    if (!group) return;
    setSelectedAddonIds((prev) => {
      if (prev.includes(addonId)) return prev.filter((id) => id !== addonId);
      const groupIds = group.addons.map((a) => a.id);
      const currentInGroup = prev.filter((id) => groupIds.includes(id));
      if (currentInGroup.length >= maxSelect) {
        return [...prev.filter((id) => id !== currentInGroup[0]), addonId];
      }
      return [...prev, addonId];
    });
  };

  const sheetUnitPrice = useMemo(() => {
    if (!activeItem) return 0;
    const base = activeItem.variants.length > 0 ? activeItem.variants[selectedVariantIdx]?.price ?? activeItem.price : activeItem.price;
    let addonSum = 0;
    for (const g of activeItem.addonGroups) {
      for (const a of g.addons) {
        if (selectedAddonIds.includes(a.id)) addonSum += a.price;
      }
    }
    return base + addonSum;
  }, [activeItem, selectedVariantIdx, selectedAddonIds]);

  const addToCart = () => {
    if (!activeItem || activeItem.isSoldout) return;
    const variant = activeItem.variants.length > 0 ? activeItem.variants[selectedVariantIdx] : null;
    const chosenAddons: Array<{ name: string; price: number }> = [];
    for (const g of activeItem.addonGroups) {
      for (const a of g.addons) {
        if (selectedAddonIds.includes(a.id)) chosenAddons.push({ name: a.name, price: a.price });
      }
    }
    const key = `${activeItem.id}|${variant?.label || ''}|${selectedAddonIds.slice().sort().join(',')}`;
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + sheetQty };
        return next;
      }
      return [
        ...prev,
        {
          key,
          itemId: activeItem.id,
          name: activeItem.name,
          variantLabel: variant?.label || null,
          addons: chosenAddons,
          unitPrice: sheetUnitPrice,
          qty: sheetQty,
        },
      ];
    });
    setActiveItem(null);
    showToast(`Added ${activeItem.name} to cart`);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0)
    );
  };

  const cartCount = cart.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cart.reduce((s, l) => s + l.unitPrice * l.qty, 0);

  const handleCallWaiter = async () => {
    if (waiterBusy) return;
    setWaiterBusy(true);
    try {
      const res = await fetch('/api/call-waiter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId: restaurant.id, tableId, tableLabel: guestTable || tableLabel }),
      });
      const data = await res.json();
      showToast(data.message || data.error || 'Waiter notified!');
    } catch {
      showToast('Unable to reach staff right now.');
    } finally {
      setTimeout(() => setWaiterBusy(false), 5000);
    }
  };

  const sendWhatsAppOrder = () => {
    const phone = (restaurant.whatsapp || restaurant.phone || '').replace(/[^\d]/g, '');
    const lines = [
      `*New Order — ${restaurant.name}*`,
      guestTable ? `Table: ${guestTable}` : null,
      guestName ? `Guest: ${guestName}` : null,
      '',
      ...cart.map((l) => {
        const meta = [l.variantLabel, ...l.addons.map((a) => `+${a.name}`)].filter(Boolean).join(', ');
        return `• ${l.qty}x ${l.name}${meta ? ` (${meta})` : ''} — ${fmtPrice(l.unitPrice * l.qty, restaurant.currencySymbol, restaurant.currencyPosition)}`;
      }),
      '',
      `*Total: ${fmtPrice(cartTotal, restaurant.currencySymbol, restaurant.currencyPosition)}*`,
      guestNote ? `Note: ${guestNote}` : null,
    ].filter(Boolean);

    if (restaurant.id > 0) {
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId: restaurant.id, tableId, event: 'whatsapp_order' }),
      }).catch(() => {});
    }

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast('Opening WhatsApp order…');
  };

  const copyWifi = async () => {
    if (!restaurant.wifiPass) return;
    try {
      await navigator.clipboard.writeText(restaurant.wifiPass);
      showToast('Wi-Fi password copied!');
    } catch {
      showToast(`Password: ${restaurant.wifiPass}`);
    }
  };

  const themeClass = `theme-${restaurant.theme || 'classic'}`;

  return (
    <div
      className={`${themeClass} ${cartCount > 0 ? 'has-floating-cart' : ''}`}
      style={
        {
          '--menu-primary': restaurant.primaryColor || '#0f5c4d',
          '--menu-font': restaurant.font ? `'${restaurant.font}', sans-serif` : `'Inter', -apple-system, BlinkMacSystemFont, sans-serif`,
          minHeight: '100vh',
          background: 'var(--menu-bg)',
          color: 'var(--menu-text)',
          display: 'flex',
          flexDirection: 'column',
        } as React.CSSProperties
      }
    >
      {/* Hero */}
      <header className="menu-hero">
        {restaurant.coverImage && (
          <div className="menu-cover">
            <img src={restaurant.coverImage} alt={restaurant.name} className="menu-cover-img" />
          </div>
        )}
        <div className="menu-container menu-header-card">
          <div className="menu-identity">
            {restaurant.logo && <img src={restaurant.logo} alt={restaurant.name} className="menu-logo" />}
            <div className="menu-title-block">
              <div className="menu-title-top">
                <h1>{restaurant.name}</h1>
                {tableLabel && <span className="table-badge">{tableLabel}</span>}
              </div>
              {restaurant.tagline && <p className="menu-tagline">{restaurant.tagline}</p>}
            </div>
          </div>

          <div className="menu-header-actions">
            <button type="button" className="pill-btn" aria-pressed={infoOpen} onClick={() => setInfoOpen((v) => !v)}>
              Info &amp; Wi-Fi
            </button>
            {showLangSwitch && (
              <button
                type="button"
                className="pill-btn"
                aria-pressed={useAltLang}
                onClick={() => setUseAltLang((v) => !v)}
              >
                {useAltLang ? 'English' : 'Alt Language'}
              </button>
            )}
            {restaurant.callWaiterEnabled && (
              <button type="button" className="pill-btn pill-btn-accent" disabled={waiterBusy} onClick={handleCallWaiter}>
                {waiterBusy ? 'Staff Notified ✓' : '🔔 Call Waiter'}
              </button>
            )}
          </div>

          {infoOpen && (
            <div className="info-drawer">
              {restaurant.address && <div className="info-row"><span>📍 {restaurant.address}</span></div>}
              {restaurant.phone && (
                <div className="info-row">
                  <span>📞 {restaurant.phone}</span>
                  <a href={`tel:${restaurant.phone}`} className="copy-wifi-btn">Call</a>
                </div>
              )}
              {restaurant.wifiName && (
                <div className="info-row">
                  <span>📶 Wi-Fi: <strong>{restaurant.wifiName}</strong> {restaurant.wifiPass ? `· ${restaurant.wifiPass}` : ''}</span>
                  {restaurant.wifiPass && (
                    <button type="button" className="copy-wifi-btn" onClick={copyWifi}>Copy</button>
                  )}
                </div>
              )}
              {(restaurant.taxLabel || restaurant.serviceChargeNote) && (
                <div className="info-notes">
                  {[restaurant.taxLabel, restaurant.serviceChargeNote].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Sticky Controls */}
      <div className="sticky-controls">
        <div className="menu-container">
          <div className="search-filter-row">
            <div className="search-input-wrap">
              <span className="search-icon">🔍</span>
              <input
                type="search"
                className="menu-search-input"
                placeholder="Search dishes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="veg-filter-btn"
              aria-pressed={vegOnly}
              onClick={() => setVegOnly((v) => !v)}
            >
              <span className="diet-dot" />
              Veg
            </button>
          </div>

          <div className="cat-tabs-scroll">
            {filteredCategories.map((cat, idx) => (
              <a key={cat.id} href={`#cat-${cat.id}`} className={`cat-tab ${idx === 0 ? 'is-active' : ''}`}>
                {useAltLang && cat.nameAlt ? cat.nameAlt : cat.name}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Menu Content */}
      <main className="menu-main menu-container">
        {filteredCategories.length === 0 ? (
          <div className="menu-empty-card">
            <p>No dishes match your filter.</p>
          </div>
        ) : (
          filteredCategories.map((cat) => (
            <section key={cat.id} id={`cat-${cat.id}`} className="menu-cat-section">
              <div className="cat-section-head">
                <h2>{useAltLang && cat.nameAlt ? cat.nameAlt : cat.name}</h2>
                <span className="cat-count">{cat.items.length}</span>
              </div>
              <div className="menu-items-grid">
                {cat.items.map((item) => (
                  <article
                    key={item.id}
                    className={`menu-item-card ${item.isSoldout ? 'is-soldout' : ''}`}
                    onClick={() => openItem(item)}
                  >
                    <div className="item-card-body">
                      <div className="item-badges-row">
                        <span className={`diet-dot diet-${item.foodType}`} title={item.foodType} />
                        {item.isSoldout && <span className="tag-pill tag-soldout">Sold Out</span>}
                        {item.tags.map((tag) => (
                          <span key={tag} className="tag-pill">{tag}</span>
                        ))}
                        {item.spiceLevel !== 'none' && <span className="spice-pill">🌶 {item.spiceLevel}</span>}
                      </div>
                      <h3 className="item-card-title">{useAltLang && item.nameAlt ? item.nameAlt : item.name}</h3>
                      {(item.description || item.descriptionAlt) && (
                        <p className="item-card-desc">
                          {useAltLang && item.descriptionAlt ? item.descriptionAlt : item.description}
                        </p>
                      )}
                      <div className="item-card-footer">
                        <span className="item-card-price">
                          {fmtPrice(
                            item.variants.length > 0 ? Math.min(...item.variants.map((v) => v.price)) : item.price,
                            restaurant.currencySymbol,
                            restaurant.currencyPosition
                          )}
                          {item.variants.length > 0 ? '+' : ''}
                        </span>
                        {(item.variants.length > 0 || item.addonGroups.length > 0) && (
                          <span className="customizable-hint">Customizable</span>
                        )}
                      </div>
                    </div>
                    {item.image && (
                      <div className="item-card-media">
                        <img src={item.image} alt={item.name} className="item-card-img" />
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))
        )}
      </main>

      {/* Footer */}
      <footer className="menu-footer">
        <div className="menu-container">
          {restaurant.address && <p className="footer-address">{restaurant.address}</p>}
          <div className="footer-links-row">
            {restaurant.mapsUrl && (
              <a href={restaurant.mapsUrl} target="_blank" rel="noreferrer" className="footer-pill">
                Directions
              </a>
            )}
            {restaurant.phone && (
              <a href={`tel:${restaurant.phone}`} className="footer-pill">
                Call Restaurant
              </a>
            )}
          </div>
          {!removeBranding && (
            <p className="powered-by">
              Powered by <Link href="/">MenuQR SaaS</Link>
            </p>
          )}
        </div>
      </footer>

      {/* Item Detail Sheet */}
      {activeItem && (
        <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setActiveItem(null)}>
          <div className="item-sheet">
            <div className="sheet-handle" />
            <button type="button" className="sheet-close" onClick={() => setActiveItem(null)}>×</button>
            {activeItem.image && <img src={activeItem.image} alt={activeItem.name} className="sheet-img" />}
            <div className="item-badges-row">
              <span className={`diet-dot diet-${activeItem.foodType}`} />
              {activeItem.isSoldout && <span className="tag-pill tag-soldout">Sold Out</span>}
              {activeItem.tags.map((t) => <span key={t} className="tag-pill">{t}</span>)}
            </div>
            <h3 className="sheet-title">{useAltLang && activeItem.nameAlt ? activeItem.nameAlt : activeItem.name}</h3>
            {(activeItem.description || activeItem.descriptionAlt) && (
              <p className="sheet-desc">
                {useAltLang && activeItem.descriptionAlt ? activeItem.descriptionAlt : activeItem.description}
              </p>
            )}

            {activeItem.variants.length > 0 && (
              <div className="sheet-group">
                <div className="sheet-group-head">
                  <span>Choose Size / Variant</span>
                  <span className="sheet-group-rule">Required</span>
                </div>
                {activeItem.variants.map((v, idx) => (
                  <label key={v.id} className="sheet-option">
                    <span className="sheet-option-left">
                      <input
                        type="radio"
                        name="variant"
                        checked={selectedVariantIdx === idx}
                        onChange={() => setSelectedVariantIdx(idx)}
                      />
                      <span>{v.label}</span>
                    </span>
                    <strong>{fmtPrice(v.price, restaurant.currencySymbol, restaurant.currencyPosition)}</strong>
                  </label>
                ))}
              </div>
            )}

            {activeItem.addonGroups.map((g) => (
              <div key={g.id} className="sheet-group">
                <div className="sheet-group-head">
                  <span>{g.name}</span>
                  <span className="sheet-group-rule">Up to {g.maxSelect}</span>
                </div>
                {g.addons.map((a) => (
                  <label key={a.id} className="sheet-option">
                    <span className="sheet-option-left">
                      <input
                        type="checkbox"
                        checked={selectedAddonIds.includes(a.id)}
                        onChange={() => toggleAddon(a.id, g.id, g.maxSelect)}
                      />
                      <span>{a.name}</span>
                    </span>
                    <span>+{fmtPrice(a.price, restaurant.currencySymbol, restaurant.currencyPosition)}</span>
                  </label>
                ))}
              </div>
            ))}

            {restaurant.whatsappOrderEnabled && (
              <div className="sheet-footer">
                <div className="qty-stepper">
                  <button type="button" className="qty-btn" onClick={() => setSheetQty((q) => Math.max(1, q - 1))}>−</button>
                  <span className="qty-val">{sheetQty}</span>
                  <button type="button" className="qty-btn" onClick={() => setSheetQty((q) => q + 1)}>+</button>
                </div>
                <button
                  type="button"
                  className="menu-btn-primary"
                  disabled={activeItem.isSoldout}
                  onClick={addToCart}
                >
                  {activeItem.isSoldout
                    ? 'Currently Sold Out'
                    : `Add · ${fmtPrice(sheetUnitPrice * sheetQty, restaurant.currencySymbol, restaurant.currencyPosition)}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Cart Bar */}
      {restaurant.whatsappOrderEnabled && cartCount > 0 && !cartOpen && (
        <div className="cart-floating-bar">
          <button type="button" className="cart-bar-btn" onClick={() => setCartOpen(true)}>
            <span>{cartCount} item{cartCount > 1 ? 's' : ''} · {fmtPrice(cartTotal, restaurant.currencySymbol, restaurant.currencyPosition)}</span>
            <span>View Cart →</span>
          </button>
        </div>
      )}

      {/* Cart Checkout Sheet */}
      {cartOpen && (
        <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setCartOpen(false)}>
          <div className="item-sheet">
            <div className="sheet-handle" />
            <button type="button" className="sheet-close" onClick={() => setCartOpen(false)}>×</button>
            <div className="cart-sheet-head">
              <h3 style={{ margin: 0 }}>Your Order</h3>
              <button type="button" className="text-btn" onClick={() => { setCart([]); setCartOpen(false); }}>Clear</button>
            </div>
            <div className="cart-lines">
              {cart.map((l) => (
                <div key={l.key} className="cart-line">
                  <div className="cart-line-info">
                    <strong>{l.name}</strong>
                    {(l.variantLabel || l.addons.length > 0) && (
                      <div className="cart-line-addons">
                        {[l.variantLabel, ...l.addons.map((a) => `+${a.name}`)].filter(Boolean).join(', ')}
                      </div>
                    )}
                    <div className="cart-line-price">
                      {fmtPrice(l.unitPrice * l.qty, restaurant.currencySymbol, restaurant.currencyPosition)}
                    </div>
                  </div>
                  <div className="qty-stepper">
                    <button type="button" className="qty-btn" onClick={() => updateCartQty(l.key, -1)}>−</button>
                    <span className="qty-val">{l.qty}</span>
                    <button type="button" className="qty-btn" onClick={() => updateCartQty(l.key, 1)}>+</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="cart-total-row">
              <strong>Total</strong>
              <strong>{fmtPrice(cartTotal, restaurant.currencySymbol, restaurant.currencyPosition)}</strong>
            </div>
            <p className="cart-notes-hint">{restaurant.taxLabel || 'Prices as displayed on menu'}</p>
            <div className="cart-form">
              <input
                type="text"
                className="cart-input"
                placeholder="Table number (e.g. Table 4)"
                value={guestTable}
                onChange={(e) => setGuestTable(e.target.value)}
              />
              <input
                type="text"
                className="cart-input"
                placeholder="Your name (optional)"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
              />
              <input
                type="text"
                className="cart-input"
                placeholder="Cooking instructions (optional)"
                value={guestNote}
                onChange={(e) => setGuestNote(e.target.value)}
              />
              <button type="button" className="menu-btn-primary btn-whatsapp" onClick={sendWhatsAppOrder}>
                Send Order on WhatsApp →
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="menu-toast">{toast}</div>}
    </div>
  );
}
