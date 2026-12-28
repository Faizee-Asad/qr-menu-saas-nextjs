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

function normalizeExternalUrl(raw: string): string {
  const s = raw.trim();
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'MQ';
}

function foodEmoji(foodType: 'veg' | 'nonveg' | 'egg'): string {
  if (foodType === 'nonveg') return '🍖';
  if (foodType === 'egg') return '🍳';
  return '🥗';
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
  initialOrderMode = 'dine_in',
  showLangSwitch = false,
  removeBranding = false,
}: {
  restaurant: PublicRestaurant;
  categories: PublicMenuCategory[];
  tableId?: number | null;
  tableLabel?: string;
  initialOrderMode?: 'dine_in' | 'takeaway' | 'delivery';
  showLangSwitch?: boolean;
  removeBranding?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [useAltLang, setUseAltLang] = useState(false);
  const [activeCatId, setActiveCatId] = useState<number>(categories[0]?.id ?? 0);
  const [infoOpen, setInfoOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [serviceBusy, setServiceBusy] = useState('');

  const [activeItem, setActiveItem] = useState<PublicMenuItem | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);
  const [sheetQty, setSheetQty] = useState(1);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderMode, setOrderMode] = useState<'dine_in' | 'takeaway' | 'delivery'>(initialOrderMode);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestAddress, setGuestAddress] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [guestNote, setGuestNote] = useState('');
  const [guestTable, setGuestTable] = useState(tableLabel);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewName, setReviewName] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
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

  const totalItemsCount = useMemo(
    () => categories.reduce((sum, c) => sum + c.items.length, 0),
    [categories]
  );

  const featuredItems = useMemo(() => {
    // Avoid showing a duplicate "Chef's Picks" strip when a menu only has 1-2 items
    if (totalItemsCount < 3) return [];
    const out: PublicMenuItem[] = [];
    for (const c of categories) {
      for (const it of c.items) {
        if (!it.isSoldout && (it.tags.includes('Bestseller') || it.tags.includes('Chef Special'))) {
          out.push(it);
        }
      }
    }
    return out.slice(0, 8);
  }, [categories, totalItemsCount]);

  const itemQtyInCart = (itemId: number) =>
    cart.filter((l) => l.itemId === itemId).reduce((s, l) => s + l.qty, 0);

  const decrementSimpleItem = (e: React.MouseEvent, item: PublicMenuItem) => {
    e.stopPropagation();
    const key = `${item.id}||`;
    const exists = cart.find((l) => l.key === key);
    if (exists) {
      updateCartQty(key, -1);
    } else {
      setCartOpen(true);
    }
  };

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

  const quickAdd = (e: React.MouseEvent, item: PublicMenuItem) => {
    e.stopPropagation();
    if (item.isSoldout) return;
    if (item.variants.length > 0 || item.addonGroups.length > 0) {
      openItem(item);
      return;
    }
    const key = `${item.id}||`;
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { key, itemId: item.id, name: item.name, variantLabel: null, addons: [], unitPrice: item.price, qty: 1 }];
    });
    showToast(`Added ${item.name}`);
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
      return [...prev, { key, itemId: activeItem.id, name: activeItem.name, variantLabel: variant?.label || null, addons: chosenAddons, unitPrice: sheetUnitPrice, qty: sheetQty }];
    });
    setActiveItem(null);
    showToast(`Added ${activeItem.name} to cart`);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) => prev.map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l)).filter((l) => l.qty > 0));
  };

  const cartCount = cart.reduce((s, l) => s + l.qty, 0);
  const subtotal = cart.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discount) : 0;
  const gstPct = Number(restaurant.gstPercent ?? 5);
  const tax = Math.round(Math.max(0, subtotal - discount) * (gstPct / 100) * 100) / 100;
  const grandTotal = Math.round((Math.max(0, subtotal - discount) + tax) * 100) / 100;

  const applyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponMsg('');
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurantId: restaurant.id, code: couponInput.trim(), subtotal }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAppliedCoupon(null);
      setCouponMsg(data.error || 'Invalid coupon.');
      return;
    }
    setAppliedCoupon({ code: data.code, discount: data.discount });
    setCouponMsg(data.message);
  };

  const sendServiceRequest = async (type: 'waiter' | 'water' | 'bill') => {
    if (serviceBusy) return;
    setServiceBusy(type);
    try {
      const res = await fetch('/api/call-waiter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId: restaurant.id, tableId, tableLabel: guestTable || tableLabel, type }),
      });
      const data = await res.json();
      showToast(data.message || data.error || 'Request sent!');
    } catch {
      showToast('Unable to reach staff right now.');
    } finally {
      setTimeout(() => setServiceBusy(''), 4000);
    }
  };

  const submitOrder = async (viaWhatsapp: boolean) => {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId: restaurant.id,
          tableId,
          tableLabel: orderMode === 'dine_in' ? guestTable : undefined,
          guestName: guestName || undefined,
          guestPhone: guestPhone || undefined,
          guestAddress: orderMode === 'delivery' ? guestAddress : undefined,
          pickupTime: orderMode === 'takeaway' ? pickupTime : undefined,
          note: guestNote || undefined,
          mode: orderMode,
          couponCode: appliedCoupon?.code,
          sentViaWhatsapp: viaWhatsapp,
          items: cart.map((l) => ({
            itemId: restaurant.id > 0 ? l.itemId : undefined,
            name: l.name,
            variantLabel: l.variantLabel,
            addonsText: l.addons.map((a) => a.name).join(', ') || null,
            unitPrice: l.unitPrice,
            qty: l.qty,
          })),
        }),
      });
      const data = await res.json();
      const orderNo = data.orderNo || 'NEW';

      if (viaWhatsapp) {
        const phone = (restaurant.whatsapp || restaurant.phone || '').replace(/[^\d]/g, '');
        const modeText = orderMode === 'dine_in' ? 'Dine-in' : orderMode === 'takeaway' ? 'Takeaway' : 'Delivery';
        const lines = [
          `*Order #${orderNo} — ${restaurant.name}*`,
          `Mode: ${modeText}`,
          orderMode === 'dine_in' && guestTable ? `Table: ${guestTable}` : null,
          orderMode === 'takeaway' && pickupTime ? `Pickup: ${pickupTime}` : null,
          orderMode === 'delivery' && guestAddress ? `Address: ${guestAddress}` : null,
          guestName ? `Guest: ${guestName}` : null,
          guestPhone ? `Phone: ${guestPhone}` : null,
          '',
          ...cart.map((l) => {
            const meta = [l.variantLabel, ...l.addons.map((a) => `+${a.name}`)].filter(Boolean).join(', ');
            return `• ${l.qty}x ${l.name}${meta ? ` (${meta})` : ''} — ${fmtPrice(l.unitPrice * l.qty, restaurant.currencySymbol, restaurant.currencyPosition)}`;
          }),
          '',
          `Subtotal: ${fmtPrice(subtotal, restaurant.currencySymbol, restaurant.currencyPosition)}`,
          discount > 0 ? `Discount (${appliedCoupon?.code}): -${fmtPrice(discount, restaurant.currencySymbol, restaurant.currencyPosition)}` : null,
          gstPct > 0 ? `GST (${gstPct}%): ${fmtPrice(tax, restaurant.currencySymbol, restaurant.currencyPosition)}` : null,
          `*Grand Total: ${fmtPrice(grandTotal, restaurant.currencySymbol, restaurant.currencyPosition)}*`,
          guestNote ? `Note: ${guestNote}` : null,
        ].filter(Boolean);

        if (restaurant.id > 0) {
          fetch('/api/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ restaurantId: restaurant.id, tableId, event: 'whatsapp_order' }),
          }).catch(() => {});
        }
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
      }

      setCart([]);
      setAppliedCoupon(null);
      setCartOpen(false);
      showToast(
        orderMode === 'dine_in'
          ? `Added to ${guestTable || 'your table'}'s running tab! Keep ordering — pay once when you finish.`
          : `Order ${orderNo} placed successfully!`
      );
    } catch {
      showToast('Could not submit order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurantId: restaurant.id, rating: reviewRating, guestName: reviewName, comment: reviewComment }),
    });
    const data = await res.json();
    showToast(data.message || data.error || 'Thanks!');
    if (res.ok) {
      setReviewOpen(false);
      setReviewComment('');
    }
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

  return (
    <div
      className={`menu-page-root theme-${restaurant.theme || 'classic'} ${cartCount > 0 ? 'has-floating-cart' : ''}`}
      style={
        {
          '--menu-primary': restaurant.primaryColor || '#C83E2B',
          '--menu-font': restaurant.font ? `'${restaurant.font}', sans-serif` : `'Plus Jakarta Sans', sans-serif`,
        } as React.CSSProperties
      }
    >
      {restaurant.promoBanner && <div className="menu-promo-bar">{restaurant.promoBanner}</div>}

      <header className="menu-hero">
        <div className="menu-cover">
          {restaurant.coverImage && (
            <img src={restaurant.coverImage} alt={restaurant.name} className="menu-cover-img" />
          )}
          <div className="menu-cover-scrim" />
        </div>
        <div className="menu-container menu-header-card">
          <div className="menu-identity">
            {restaurant.logo ? (
              <img src={restaurant.logo} alt={restaurant.name} className="menu-logo" />
            ) : (
              <div className="menu-logo-fallback" aria-hidden="true">{getInitials(restaurant.name)}</div>
            )}
            <div className="menu-title-block">
              <div className="menu-title-top">
                <h1>{restaurant.name}</h1>
                {tableLabel && <span className="table-badge">{tableLabel}</span>}
                {restaurant.avgRating && (
                  <span className="rating-badge">⭐ {restaurant.avgRating.toFixed(1)} {restaurant.reviewCount ? `(${restaurant.reviewCount})` : ''}</span>
                )}
              </div>
              {restaurant.tagline && <p className="menu-tagline">{restaurant.tagline}</p>}
            </div>
          </div>

          <div className="menu-header-actions">
            <button type="button" className="pill-btn" aria-pressed={infoOpen} onClick={() => setInfoOpen((v) => !v)}>
              Info &amp; Wi-Fi
            </button>
            {showLangSwitch && (
              <button type="button" className="pill-btn" aria-pressed={useAltLang} onClick={() => setUseAltLang((v) => !v)}>
                {useAltLang ? 'English' : 'Alt Lang'}
              </button>
            )}
            {restaurant.callWaiterEnabled && (
              <>
                <button type="button" className="pill-btn pill-btn-accent" disabled={serviceBusy === 'waiter'} onClick={() => sendServiceRequest('waiter')}>
                  {serviceBusy === 'waiter' ? 'Notified ✓' : '🔔 Waiter'}
                </button>
                <button type="button" className="pill-btn" disabled={serviceBusy === 'water'} onClick={() => sendServiceRequest('water')}>
                  {serviceBusy === 'water' ? 'Sent ✓' : '💧 Water'}
                </button>
                <button type="button" className="pill-btn pill-btn-danger" disabled={serviceBusy === 'bill'} onClick={() => sendServiceRequest('bill')}>
                  {serviceBusy === 'bill' ? 'Sent ✓' : '🧾 Bill'}
                </button>
              </>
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
                  {restaurant.wifiPass && <button type="button" className="copy-wifi-btn" onClick={copyWifi}>Copy</button>}
                </div>
              )}
              {(() => {
                const notes = [restaurant.taxLabel, restaurant.serviceChargeNote]
                  .map((v) => (v || '').trim())
                  .filter((v) => v !== '' && v !== '0');
                return notes.length > 0 ? <div className="info-notes">{notes.join(' · ')}</div> : null;
              })()}
            </div>
          )}
        </div>
      </header>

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
            <button type="button" className="veg-filter-btn" aria-pressed={vegOnly} onClick={() => setVegOnly((v) => !v)}>
              <span className="diet-dot" /> Veg
            </button>
          </div>
          <div className="cat-tabs-scroll">
            {filteredCategories.map((cat, idx) => {
              const isActive = activeCatId ? activeCatId === cat.id : idx === 0;
              return (
                <a
                  key={cat.id}
                  href={`#cat-${cat.id}`}
                  className={`cat-tab ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveCatId(cat.id)}
                >
                  {useAltLang && cat.nameAlt ? cat.nameAlt : cat.name}
                </a>
              );
            })}
          </div>
        </div>
      </div>

      <main className="menu-main menu-container">
        {/* Chef's Picks Carousel */}
        {!search && !vegOnly && featuredItems.length > 0 && (
          <section className="picks-section">
            <h2 className="picks-title">🔥 Chef&apos;s Picks &amp; Bestsellers</h2>
            <div className="picks-scroll">
              {featuredItems.map((it) => (
                <div key={it.id} className="pick-card" onClick={() => openItem(it)}>
                  {it.image && <img src={it.image} alt={it.name} />}
                  <div className="pick-card-body">
                    <strong>{useAltLang && it.nameAlt ? it.nameAlt : it.name}</strong>
                    <span>{fmtPrice(it.variants.length ? Math.min(...it.variants.map((v) => v.price)) : it.price, restaurant.currencySymbol, restaurant.currencyPosition)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {filteredCategories.length === 0 ? (
          <div className="menu-empty-card"><p>No dishes match your filter.</p></div>
        ) : (
          filteredCategories.map((cat) => (
            <section key={cat.id} id={`cat-${cat.id}`} className="menu-cat-section">
              <div className="cat-section-head">
                <h2>{useAltLang && cat.nameAlt ? cat.nameAlt : cat.name}</h2>
                <span className="cat-count">{cat.items.length}</span>
              </div>
              <div className={`menu-items-grid ${cat.items.length === 1 ? 'is-single' : ''}`}>
                {cat.items.map((item) => {
                  const qty = itemQtyInCart(item.id);
                  return (
                    <article key={item.id} className={`menu-item-card ${item.isSoldout ? 'is-soldout' : ''}`} onClick={() => openItem(item)}>
                      <div className="item-card-body">
                        <div className="item-badges-row">
                          <span className={`diet-dot diet-${item.foodType}`} />
                          {item.isSoldout && <span className="tag-pill tag-soldout">Sold Out</span>}
                          {item.tags.map((tag) => <span key={tag} className="tag-pill">{tag}</span>)}
                          {item.spiceLevel !== 'none' && <span className="spice-pill">🌶 {item.spiceLevel}</span>}
                        </div>
                        <h3 className="item-card-title">{useAltLang && item.nameAlt ? item.nameAlt : item.name}</h3>
                        {(item.description || item.descriptionAlt) && (
                          <p className="item-card-desc">{useAltLang && item.descriptionAlt ? item.descriptionAlt : item.description}</p>
                        )}
                        <div className="item-card-footer">
                          <div className="item-card-price-wrap">
                            <span className="item-card-price">
                              {fmtPrice(item.variants.length > 0 ? Math.min(...item.variants.map((v) => v.price)) : item.price, restaurant.currencySymbol, restaurant.currencyPosition)}
                              {item.variants.length > 0 ? '+' : ''}
                            </span>
                            {(item.variants.length > 0 || item.addonGroups.length > 0) && (
                              <span className="customizable-hint">Customizable</span>
                            )}
                          </div>
                          {restaurant.whatsappOrderEnabled && !item.isSoldout && (
                            qty > 0 ? (
                              <div className="card-qty-pill" onClick={(e) => e.stopPropagation()}>
                                <button type="button" onClick={(e) => decrementSimpleItem(e, item)}>−</button>
                                <span>{qty}</span>
                                <button type="button" onClick={(e) => quickAdd(e, item)}>+</button>
                              </div>
                            ) : (
                              <button type="button" className="quick-add-btn" onClick={(e) => quickAdd(e, item)}>
                                + ADD
                              </button>
                            )
                          )}
                        </div>
                      </div>
                      <div className="item-card-media">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="item-card-img" />
                        ) : (
                          <div className="item-card-placeholder" aria-hidden="true">{foodEmoji(item.foodType)}</div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </main>

      <footer className="menu-footer">
        <div className="menu-container">
          {restaurant.address && <p style={{ margin: 0 }}>{restaurant.address}</p>}
          <div className="footer-links-row">
            {restaurant.mapsUrl && <a href={normalizeExternalUrl(restaurant.mapsUrl)} target="_blank" rel="noreferrer" className="footer-pill">Directions</a>}
            {restaurant.phone && <a href={`tel:${restaurant.phone}`} className="footer-pill">Call Restaurant</a>}
            <button type="button" className="footer-pill" onClick={() => setReviewOpen(true)}>⭐ Rate Your Visit</button>
          </div>
          {!removeBranding && (
            <p className="powered-by" style={{ margin: 0 }}>Powered by <Link href="/">MenuQR SaaS</Link></p>
          )}
        </div>
      </footer>

      {/* Item Detail Sheet */}
      {activeItem && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setActiveItem(null)}>
          <div className="item-sheet">
            <div className="sheet-handle" />
            <button type="button" className="sheet-close" onClick={() => setActiveItem(null)}>×</button>
            {activeItem.image && <img src={activeItem.image} alt={activeItem.name} className="sheet-img" />}
            <div className="item-badges-row">
              <span className={`diet-dot diet-${activeItem.foodType}`} />
              {activeItem.isSoldout && <span className="tag-pill tag-soldout">Sold Out</span>}
              {activeItem.tags.map((t) => <span key={t} className="tag-pill">{t}</span>)}
              {activeItem.spiceLevel !== 'none' && <span className="spice-pill">🌶 {activeItem.spiceLevel}</span>}
            </div>
            <h3 className="sheet-title">{useAltLang && activeItem.nameAlt ? activeItem.nameAlt : activeItem.name}</h3>
            {(activeItem.description || activeItem.descriptionAlt) && (
              <p className="sheet-desc">{useAltLang && activeItem.descriptionAlt ? activeItem.descriptionAlt : activeItem.description}</p>
            )}

            {activeItem.variants.length > 0 && (
              <div className="sheet-group">
                <div className="sheet-group-head"><span>Choose Size / Variant</span><span className="sheet-group-rule">Required</span></div>
                {activeItem.variants.map((v, idx) => (
                  <label key={v.id} className="sheet-option">
                    <span className="sheet-option-left">
                      <input type="radio" name="variant" checked={selectedVariantIdx === idx} onChange={() => setSelectedVariantIdx(idx)} />
                      <span>{v.label}</span>
                    </span>
                    <strong>{fmtPrice(v.price, restaurant.currencySymbol, restaurant.currencyPosition)}</strong>
                  </label>
                ))}
              </div>
            )}

            {activeItem.addonGroups.map((g) => (
              <div key={g.id} className="sheet-group">
                <div className="sheet-group-head"><span>{g.name}</span><span className="sheet-group-rule">Up to {g.maxSelect}</span></div>
                {g.addons.map((a) => (
                  <label key={a.id} className="sheet-option">
                    <span className="sheet-option-left">
                      <input type="checkbox" checked={selectedAddonIds.includes(a.id)} onChange={() => toggleAddon(a.id, g.id, g.maxSelect)} />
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
                <button type="button" className="menu-btn-primary" disabled={activeItem.isSoldout} onClick={addToCart}>
                  {activeItem.isSoldout ? 'Currently Sold Out' : `Add · ${fmtPrice(sheetUnitPrice * sheetQty, restaurant.currencySymbol, restaurant.currencyPosition)}`}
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
            <span>{cartCount} item{cartCount > 1 ? 's' : ''} · {fmtPrice(grandTotal, restaurant.currencySymbol, restaurant.currencyPosition)}</span>
            <span>View Order →</span>
          </button>
        </div>
      )}

      {/* Cart Checkout Sheet */}
      {cartOpen && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setCartOpen(false)}>
          <div className="item-sheet">
            <div className="sheet-handle" />
            <button type="button" className="sheet-close" onClick={() => setCartOpen(false)}>×</button>
            <div className="cart-sheet-head">
              <h3 style={{ margin: 0, fontFamily: 'var(--menu-display)' }}>Your Order</h3>
              <button type="button" className="text-btn" onClick={() => { setCart([]); setAppliedCoupon(null); setCartOpen(false); }}>Clear</button>
            </div>

            <div className="mode-pills">
              {([['dine_in', '🍽️ Dine-in'], ['takeaway', '🛍️ Takeaway'], ['delivery', '🛵 Delivery']] as const).map(([m, label]) => (
                <button key={m} type="button" className={`mode-pill ${orderMode === m ? 'is-active' : ''}`} onClick={() => setOrderMode(m)}>
                  {label}
                </button>
              ))}
            </div>

            <div className="cart-lines">
              {cart.map((l) => (
                <div key={l.key} className="cart-line">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>{l.name}</strong>
                    {(l.variantLabel || l.addons.length > 0) && (
                      <div className="cart-line-addons">{[l.variantLabel, ...l.addons.map((a) => `+${a.name}`)].filter(Boolean).join(', ')}</div>
                    )}
                    <div className="cart-line-price">{fmtPrice(l.unitPrice * l.qty, restaurant.currencySymbol, restaurant.currencyPosition)}</div>
                  </div>
                  <div className="qty-stepper">
                    <button type="button" className="qty-btn" onClick={() => updateCartQty(l.key, -1)}>−</button>
                    <span className="qty-val">{l.qty}</span>
                    <button type="button" className="qty-btn" onClick={() => updateCartQty(l.key, 1)}>+</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="coupon-row">
              <input className="cart-input" placeholder="Coupon code (e.g. DEMO10)" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} />
              <button type="button" className="pill-btn" style={{ minHeight: 42 }} onClick={applyCoupon}>Apply</button>
            </div>
            {couponMsg && <div style={{ fontSize: '0.78rem', fontWeight: 700, color: appliedCoupon ? '#1e7e45' : '#c83e2b', marginBottom: '0.5rem' }}>{couponMsg}</div>}

            <div className="cart-totals-box">
              <div className="cart-total-row"><span>Subtotal</span><span>{fmtPrice(subtotal, restaurant.currencySymbol, restaurant.currencyPosition)}</span></div>
              {discount > 0 && <div className="cart-total-row" style={{ color: '#1e7e45' }}><span>Discount ({appliedCoupon?.code})</span><span>−{fmtPrice(discount, restaurant.currencySymbol, restaurant.currencyPosition)}</span></div>}
              {gstPct > 0 && <div className="cart-total-row"><span>GST ({gstPct}%)</span><span>{fmtPrice(tax, restaurant.currencySymbol, restaurant.currencyPosition)}</span></div>}
              <div className="cart-total-row cart-total-grand"><strong>Total</strong><strong>{fmtPrice(grandTotal, restaurant.currencySymbol, restaurant.currencyPosition)}</strong></div>
            </div>

            <div className="cart-form">
              {orderMode === 'dine_in' && <input className="cart-input" placeholder="Table number (e.g. Table 4)" value={guestTable} onChange={(e) => setGuestTable(e.target.value)} />}
              {orderMode === 'takeaway' && <input className="cart-input" placeholder="Pickup time (e.g. 8:15 PM)" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} />}
              {orderMode === 'delivery' && <input className="cart-input" placeholder="Delivery address" value={guestAddress} onChange={(e) => setGuestAddress(e.target.value)} />}
              <input className="cart-input" placeholder="Your name (optional)" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
              <input className="cart-input" placeholder="Phone number (optional)" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} />
              <input className="cart-input" placeholder="Cooking instructions (optional)" value={guestNote} onChange={(e) => setGuestNote(e.target.value)} />
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                <button type="button" className="menu-btn-primary" disabled={submitting} onClick={() => submitOrder(false)}>
                  Place Order
                </button>
                <button type="button" className="menu-btn-primary btn-whatsapp" disabled={submitting} onClick={() => submitOrder(true)}>
                  WhatsApp →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rating Modal */}
      {reviewOpen && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setReviewOpen(false)}>
          <div className="item-sheet">
            <div className="sheet-handle" />
            <button type="button" className="sheet-close" onClick={() => setReviewOpen(false)}>×</button>
            <h3 className="sheet-title">Rate {restaurant.name}</h3>
            <p className="sheet-desc">How was the food and service today?</p>
            <form onSubmit={submitReview} className="cart-form">
              <div className="stars-row">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={`star-btn ${n <= reviewRating ? 'is-on' : ''}`} onClick={() => setReviewRating(n)}>⭐</button>
                ))}
              </div>
              <input className="cart-input" placeholder="Your name (optional)" value={reviewName} onChange={(e) => setReviewName(e.target.value)} />
              <textarea className="cart-input" rows={3} placeholder="Share a quick comment..." value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} />
              <button type="submit" className="menu-btn-primary">Submit Feedback</button>
            </form>
          </div>
        </div>
      )}

      {toast && <div className="menu-toast">{toast}</div>}
    </div>
  );
}
