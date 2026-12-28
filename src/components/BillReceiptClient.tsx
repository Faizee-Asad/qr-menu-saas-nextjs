'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';

interface ReceiptItem {
  id: number;
  name: string;
  variantLabel: string | null;
  addonsText: string | null;
  unitPrice: number;
  qty: number;
  lineTotal: number;
}

export interface ReceiptData {
  id: number;
  billNo: string;
  tableLabel: string | null;
  guestName: string | null;
  guestPhone: string | null;
  mode: string;
  couponCode: string | null;
  subtotal: number;
  discount: number;
  gstPercent: number;
  tax: number;
  roundOff: number;
  total: number;
  status: 'unpaid' | 'paid' | 'void';
  paymentMethod: string | null;
  paidAt: string | null;
  createdAt: string;
  items: ReceiptItem[];
  restaurant: {
    name: string;
    address: string | null;
    phone: string | null;
    logo: string | null;
    gstNumber: string | null;
    upiId: string | null;
    currencySymbol: string;
  };
}

export function BillReceiptClient({ bill, isAdminView = false }: { bill: ReceiptData; isAdminView?: boolean }) {
  const router = useRouter();
  const [format, setFormat] = useState<'a4' | 'thermal'>('a4');
  const [upiQr, setUpiQr] = useState('');
  const [status, setStatus] = useState(bill.status);
  const [method, setMethod] = useState(bill.paymentMethod);

  const sym = bill.restaurant.currencySymbol || '₹';
  const cgst = Math.round((bill.tax / 2) * 100) / 100;
  const sgst = Math.round((bill.tax - cgst) * 100) / 100;

  useEffect(() => {
    if (status === 'unpaid' && bill.restaurant.upiId) {
      const upiUrl = `upi://pay?pa=${encodeURIComponent(bill.restaurant.upiId)}&pn=${encodeURIComponent(bill.restaurant.name)}&am=${bill.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(bill.billNo)}`;
      QRCode.toDataURL(upiUrl, { width: 170, margin: 1 }).then(setUpiQr).catch(() => {});
    }
  }, [status, bill.restaurant.upiId, bill.restaurant.name, bill.total, bill.billNo]);

  const markPaid = async (pm: 'cash' | 'upi' | 'card') => {
    const res = await fetch(`/api/bills/${bill.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'paid', paymentMethod: pm }),
    });
    if (res.ok) {
      setStatus('paid');
      setMethod(pm);
      router.refresh();
    }
  };

  const shareWhatsapp = () => {
    const phone = (bill.guestPhone || '').replace(/[^\d]/g, '');
    const url = `${window.location.origin}/bill/${encodeURIComponent(bill.billNo)}`;
    const text = `Thank you for dining at *${bill.restaurant.name}*!\nBill *${bill.billNo}*: *${sym}${bill.total}*\nView receipt: ${url}`;
    window.open(phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div>
      <div className="page-head-row no-print" style={{ maxWidth: 680, margin: '0 auto 1rem' }}>
        <div className="range-pills">
          <button type="button" className={`btn btn-sm ${format === 'a4' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFormat('a4')}>A4 Invoice</button>
          <button type="button" className={`btn btn-sm ${format === 'thermal' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFormat('thermal')}>80mm Thermal</button>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={shareWhatsapp}>WhatsApp</button>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => window.print()}>🖨️ Print / PDF</button>
        </div>
      </div>

      <div className={`card receipt-paper ${format === 'thermal' ? 'receipt-thermal' : 'receipt-a4'}`}>
        <div className="receipt-header">
          {bill.restaurant.logo && <img src={bill.restaurant.logo} alt={bill.restaurant.name} style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', marginBottom: 6 }} />}
          <h1 style={{ margin: '0 0 0.2rem', fontSize: format === 'thermal' ? '1.15rem' : '1.65rem' }}>{bill.restaurant.name}</h1>
          {bill.restaurant.address && <div className="muted-text" style={{ fontSize: '0.8rem' }}>{bill.restaurant.address}</div>}
          {bill.restaurant.phone && <div className="muted-text" style={{ fontSize: '0.8rem' }}>Tel: {bill.restaurant.phone}</div>}
          {bill.restaurant.gstNumber && <div style={{ fontSize: '0.78rem', fontWeight: 700, marginTop: 4 }}>GSTIN: {bill.restaurant.gstNumber}</div>}
        </div>

        <div className="receipt-meta">
          <div><strong>{bill.billNo}</strong></div>
          <div>{new Date(bill.createdAt).toLocaleString('en-IN')}</div>
          <div>{bill.tableLabel || bill.mode.replace('_', ' ')} {bill.guestName ? `· ${bill.guestName}` : ''}</div>
          <div>
            <span className={`status-pill status-${status === 'paid' ? 'active' : status === 'void' ? 'cancelled' : 'preparing'}`}>
              {status.toUpperCase()}{method ? ` (${method.toUpperCase()})` : ''}
            </span>
          </div>
        </div>

        <div className="receipt-items">
          {bill.items.map((it) => (
            <div key={it.id} className="receipt-line">
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{it.qty}× {it.name}</strong>
                {(it.variantLabel || it.addonsText) && (
                  <div className="muted-text" style={{ fontSize: '0.75rem' }}>
                    {[it.variantLabel, it.addonsText].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>
              <span style={{ whiteSpace: 'nowrap' }}>{sym}{it.lineTotal.toFixed(2)}</span>
            </div>
          ))}
        </div>

        <div className="receipt-totals">
          <div className="receipt-row"><span>Subtotal</span><span>{sym}{bill.subtotal.toFixed(2)}</span></div>
          {bill.discount > 0 && <div className="receipt-row"><span>Discount {bill.couponCode ? `(${bill.couponCode})` : ''}</span><span>−{sym}{bill.discount.toFixed(2)}</span></div>}
          {bill.tax > 0 && (
            <>
              <div className="receipt-row"><span>CGST ({(bill.gstPercent / 2).toFixed(1)}%)</span><span>{sym}{cgst.toFixed(2)}</span></div>
              <div className="receipt-row"><span>SGST ({(bill.gstPercent / 2).toFixed(1)}%)</span><span>{sym}{sgst.toFixed(2)}</span></div>
            </>
          )}
          {bill.roundOff !== 0 && <div className="receipt-row"><span>Round-off</span><span>{bill.roundOff > 0 ? '+' : ''}{sym}{bill.roundOff.toFixed(2)}</span></div>}
          <div className="receipt-row receipt-grand"><strong>Grand Total</strong><strong>{sym}{bill.total.toFixed(2)}</strong></div>
        </div>

        {status === 'unpaid' && upiQr && (
          <div style={{ textAlign: 'center', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px dashed var(--color-border-strong)' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>Scan to Pay via UPI</div>
            <img src={upiQr} alt="UPI Payment QR" width={150} height={150} />
            <div className="muted-text" style={{ fontSize: '0.75rem' }}>{bill.restaurant.upiId}</div>
          </div>
        )}

        <p style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '1.25rem' }}>
          Thank you for dining with us! Visit again.
        </p>
      </div>

      {isAdminView && status === 'unpaid' && (
        <div className="no-print row-actions" style={{ justifyContent: 'center', marginTop: '1rem' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => markPaid('upi')}>Mark Paid (UPI)</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => markPaid('cash')}>Mark Paid (Cash)</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => markPaid('card')}>Mark Paid (Card)</button>
        </div>
      )}
    </div>
  );
}
