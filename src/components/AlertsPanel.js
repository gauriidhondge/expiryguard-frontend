import React from 'react';
import { daysLeft, getStatus, fmtDate, CAT_EMOJI } from '../utils';

export default function AlertsPanel({ isOpen, onClose, items }) {
  const alerts = items
    .map(i => ({ ...i, dl: daysLeft(i.expDate), st: getStatus(daysLeft(i.expDate)) }))
    .filter(i => i.st !== 'safe')
    .sort((a, b) => a.dl - b.dl);

  return (
    <div className={`panel${isOpen ? ' on' : ''}`}>
      <div className="panel-head">
        <span style={{ fontSize: '1.3rem' }}>🔔</span>
        <div className="panel-title">Expiry Alerts</div>
        <button className="panel-close" onClick={onClose}>✕</button>
      </div>
      <div className="panel-body">
        {alerts.length === 0 ? (
          <div className="alerts-empty">
            <div className="alerts-empty-icon">✅</div>
            <div style={{fontFamily:'var(--font-display)',fontSize:'1.1rem',marginBottom:6}}>All Clear!</div>
            <div style={{fontSize:'.82rem'}}>All your items are safe. No alerts.</div>
          </div>
        ) : (
          <>
            <div style={{fontSize:'.72rem',fontFamily:'var(--mono)',color:'var(--text3)',marginBottom:'1rem',letterSpacing:'.08em',textTransform:'uppercase'}}>
              {alerts.length} item{alerts.length!==1?'s':''} need attention
            </div>
            {alerts.map(i => {
              const cls = i.st === 'expired' ? 'a-danger' : 'a-warn';
              const msg = i.dl < 0
                ? `Expired ${Math.abs(i.dl)} day${Math.abs(i.dl) !== 1 ? 's' : ''} ago`
                : i.dl === 0 ? 'Expires TODAY!'
                : `Expires in ${i.dl} day${i.dl !== 1 ? 's' : ''}`;
              return (
                <div key={i._id} className={`alert-card ${cls}`}>
                  {i.productImage
                    ? <img src={i.productImage} alt={i.name} className="alert-product-img"/>
                    : <div className="alert-ico">{i.icon || CAT_EMOJI[i.category] || '📦'}</div>
                  }
                  <div style={{flex:1}}>
                    <div className="alert-name">{i.name}</div>
                    <div className="alert-msg">{msg} · {fmtDate(i.expDate)}</div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
