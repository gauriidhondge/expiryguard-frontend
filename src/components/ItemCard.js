import React, { useRef, useState } from 'react';
import { daysLeft, getStatus, fmtDate, CAT_EMOJI } from '../utils';

// Category background gradients for visual interest
const CAT_GRADIENTS = {
  Food:      'linear-gradient(135deg,rgba(74,222,128,0.15),rgba(74,222,128,0.03))',
  Medicine:  'linear-gradient(135deg,rgba(129,140,248,0.15),rgba(129,140,248,0.03))',
  Dairy:     'linear-gradient(135deg,rgba(251,191,36,0.15),rgba(251,191,36,0.03))',
  Cosmetics: 'linear-gradient(135deg,rgba(244,114,182,0.15),rgba(244,114,182,0.03))',
  Beverage:  'linear-gradient(135deg,rgba(56,189,248,0.15),rgba(56,189,248,0.03))',
  Household: 'linear-gradient(135deg,rgba(251,146,60,0.15),rgba(251,146,60,0.03))',
  Other:     'linear-gradient(135deg,rgba(201,168,76,0.1),rgba(201,168,76,0.02))',
};

export default function ItemCard({ item, onEdit, onDelete }) {
  const dl  = daysLeft(item.expDate);
  const st  = getStatus(dl);
  const accent  = { safe:'safe',  warn:'warn',  expired:'danger'  }[st];
  const pillCls = { safe:'sp-safe',warn:'sp-warn',expired:'sp-danger'}[st];
  const cardCls = { safe:'c-safe', warn:'c-warn', expired:'c-expired'}[st];

  const badgeText = dl < 0
    ? `Expired ${Math.abs(dl)}d ago`
    : dl === 0 ? 'Expires today'
    : `${dl} day${dl !== 1 ? 's' : ''} left`;

  const totalLife = item.mfgDate
    ? Math.floor((new Date(item.expDate) - new Date(item.mfgDate)) / 86400000)
    : 100;
  const used = item.mfgDate
    ? Math.floor((new Date() - new Date(item.mfgDate)) / 86400000)
    : Math.max(0, 100 - Math.max(0, dl));
  const pct = Math.min(100, Math.max(0,
    Math.round(totalLife > 0 ? (used / totalLife) * 100 : dl < 0 ? 100 : 50)));
  const progColor = { safe:'var(--green)', warn:'var(--yellow)', expired:'var(--red)' }[st];
  const icon = item.icon || CAT_EMOJI[item.category] || '📦';
  const gradient = CAT_GRADIENTS[item.category] || CAT_GRADIENTS.Other;

  // Swipe-to-delete
  const swRef = useRef({});
  const [swipeX, setSwipeX] = useState(0);
  const [showBg, setShowBg] = useState(false);
  const [swiping, setSwiping] = useState(false);

  const onTouchStart = e => { swRef.current = { sx: e.touches[0].clientX, dx: 0 }; setSwiping(true); };
  const onTouchMove  = e => {
    if (!swRef.current.sx) return;
    const dx = e.touches[0].clientX - swRef.current.sx;
    if (dx > 0) return;
    swRef.current.dx = dx;
    setSwipeX(dx);
    setShowBg(Math.abs(dx) > 60);
  };
  const onTouchEnd = () => {
    setSwiping(false);
    if (swRef.current.dx < -110) { onDelete(item._id); }
    else { setSwipeX(0); setShowBg(false); }
    swRef.current = {};
  };

  return (
    <div className="swipe-wrapper">
      <div className={`swipe-bg${showBg ? ' show' : ''}`}>🗑️</div>
      <div
        className={`item-card ${cardCls}${swiping ? ' swiping' : ''}`}
        style={{ transform: swipeX ? `translateX(${swipeX}px)` : '' }}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
      >
        <div className={`card-accent ${accent}`}/>

        {/* Product image banner — shown if user uploaded one */}
        {item.productImage && (
          <div className="card-product-img-wrap">
            <img src={item.productImage} alt={item.name} className="card-product-img"/>
            <div className="card-product-img-fade"/>
          </div>
        )}

        {/* Card body with subtle category gradient */}
        <div className="card-body-inner" style={{ background: !item.productImage ? gradient : undefined }}>
          <div className="card-top">
            <div className="card-icon-wrap">{icon}</div>
            <div className="card-btns">
              <button className="card-btn" onClick={e => { e.stopPropagation(); onEdit(item); }} title="Edit">✏️</button>
              <button className="card-btn del" onClick={e => { e.stopPropagation(); onDelete(item._id); }} title="Delete">🗑️</button>
            </div>
          </div>
          <div className="card-name">{item.name}</div>
          <div className="card-cat"><span className="cat-dot"/>{item.category || 'Other'}</div>
          <div className="card-divider"/>
          <div className="card-dates">
            <div className="date-item">
              <span className="date-lbl">Manufactured</span>
              <span className="date-val">{fmtDate(item.mfgDate)}</span>
            </div>
            <div className="date-item">
              <span className="date-lbl">Expires</span>
              <span className="date-val">{fmtDate(item.expDate)}</span>
            </div>
          </div>
          <div className="card-footer">
            <span className={`status-pill ${pillCls}`}>{badgeText}</span>
            <div className="prog-track">
              <div className="prog-fill" style={{ width: `${pct}%`, background: progColor }}/>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
