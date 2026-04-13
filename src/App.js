import React, { useState, useEffect, useCallback } from 'react';
import './App.css';
import ItemCard from './components/ItemCard';
import AddItemModal from './components/AddItemModal';
import AlertsPanel from './components/AlertsPanel';
import ToastContainer, { useToast } from './components/Toast';
import AuthPage from './pages/AuthPage';
import { fetchItems, createItem, updateItem, deleteItem } from './api';
import { daysLeft, getStatus } from './utils';

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('eg_user')) || null; }
    catch { return null; }
  });

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('expiry-asc');
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeCat, setActiveCat] = useState(null);

  const { toasts, toast } = useToast();

  const loadItems = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchItems();
      setItems(data);
    } catch (err) {
      if (err.message.includes('401')) {
        handleLogout();
      } else {
        setError('Cannot reach backend. Make sure the server is running on port 5000.');
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadItems(); }, [loadItems]);

  useEffect(() => {
    if (!loading && items.length > 0) {
      const expired = items.filter(i => daysLeft(i.expDate) < 0);
      const expiring = items.filter(i => { const d = daysLeft(i.expDate); return d >= 0 && d <= 15; });
      if (expired.length) setTimeout(() => toast(`${expired.length} item${expired.length > 1 ? 's' : ''} have expired!`, 'e'), 600);
      if (expiring.length) setTimeout(() => toast(`${expiring.length} item${expiring.length > 1 ? 's' : ''} expiring within 15 days`, 'i'), 1200);
    }
  }, [loading]);

  const handleAuth = (userData) => { setUser(userData); };

  const handleLogout = () => {
    localStorage.removeItem('eg_user');
    setUser(null);
    setItems([]);
  };

  if (!user) return <AuthPage onAuth={handleAuth} />;

  const stats = items.reduce((acc, i) => {
    const s = getStatus(daysLeft(i.expDate));
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, { safe: 0, warn: 0, expired: 0 });
  const alertCount = (stats.warn || 0) + (stats.expired || 0);

  const filtered = items
    .filter(i => {
      if (activeCat) return i.category === activeCat;
      if (activeFilter === 'all') return true;
      return getStatus(daysLeft(i.expDate)) === activeFilter;
    })
    .filter(i => {
      if (!search) return true;
      return i.name.toLowerCase().includes(search.toLowerCase()) ||
        (i.category || '').toLowerCase().includes(search.toLowerCase());
    })
    .sort((a, b) => {
      if (sortBy === 'expiry-asc') return daysLeft(a.expDate) - daysLeft(b.expDate);
      if (sortBy === 'expiry-desc') return daysLeft(b.expDate) - daysLeft(a.expDate);
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'added-desc') return new Date(b.createdAt) - new Date(a.createdAt);
      return 0;
    });

  const sectionTitle = activeCat ? activeCat
    : activeFilter === 'all' ? 'All Items'
    : activeFilter === 'safe' ? 'Safe Items'
    : activeFilter === 'warn' ? 'Expiring Soon'
    : 'Expired Items';

  const handleSave = async (payload, id) => {
    if (!payload.name) { toast('Please enter an item name.', 'e'); return; }
    if (!payload.expDate) { toast('Expiry date is required.', 'e'); return; }
    setSaving(true);
    try {
      if (id) {
        const updated = await updateItem(id, payload);
        setItems(prev => prev.map(i => i._id === id ? updated : i));
        toast('Item updated!', 's');
      } else {
        const created = await createItem(payload);
        setItems(prev => [created, ...prev]);
        toast('Item saved!', 's');
      }
      setModalOpen(false);
      setEditItem(null);
    } catch (err) {
      toast(err.message || 'Failed to save item.', 'e');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const item = items.find(i => i._id === id);
    try {
      await deleteItem(id);
      setItems(prev => prev.filter(i => i._id !== id));
      toast(`"${item?.name}" removed.`, 'i');
    } catch (err) {
      toast('Failed to delete item.', 'e');
    }
  };

  const handleEdit = (item) => { setEditItem(item); setModalOpen(true); };
  const handleFilterStat = (f) => { setActiveFilter(f); setActiveCat(null); };
  const handleChipFilter = (f) => { setActiveFilter(f); setActiveCat(null); };
  const handleCatFilter = (cat) => {
    if (activeCat === cat) { setActiveCat(null); setActiveFilter('all'); }
    else { setActiveCat(cat); setActiveFilter('all'); }
  };

  const CAT_CHIPS = ['Food', 'Medicine', 'Dairy', 'Cosmetics', 'Beverage', 'Household'];
  const CAT_ICONS = { Food: '🍔', Medicine: '💊', Dairy: '🥛', Cosmetics: '💄', Beverage: '🧃', Household: '🏠' };

  return (
    <>
      {/* TOPBAR */}
      <header className="topbar">
        <div className="logo">
          <div className="logo-mark">⏳</div>
          <div>
            <div className="logo-name">ExpiryGuard</div>
            <div className="logo-tagline">Smart Expiry Tracker</div>
          </div>
        </div>
        <div className="topbar-actions">
          <div className="user-greeting">👋 {user.name.split(' ')[0]}</div>
          <button className="icon-pill" onClick={() => setPanelOpen(true)} title="Alerts">
            🔔
            {alertCount > 0 && <span className="notif-dot">{alertCount}</span>}
          </button>
          <button className="icon-pill gold" onClick={() => { setEditItem(null); setModalOpen(true); }} title="Add Item">＋</button>
          <button className="icon-pill logout-btn" onClick={handleLogout} title="Logout">🚪</button>
        </div>
      </header>

      {/* HERO STATS */}
      <div className="hero-stats">
        {[
          { key: 'all',     label: 'All',      cls: 'c-all',    val: items.length },
          { key: 'safe',    label: 'Safe',      cls: 'c-safe',   val: stats.safe },
          { key: 'warn',    label: 'Expiring',  cls: 'c-warn',   val: stats.warn },
          { key: 'expired', label: 'Expired',   cls: 'c-danger', val: stats.expired },
        ].map(s => (
          <div key={s.key}
            className={`stat-tile${activeFilter === s.key && !activeCat ? ' active-stat' : ''}`}
            onClick={() => handleFilterStat(s.key)}>
            <div className={`s-num ${s.cls}`}>{s.val}</div>
            <div className="s-lbl">{s.label}</div>
          </div>
        ))}
      </div>

      <main className="main">
        {/* TOOLBAR */}
        <div className="toolbar">
          <div className="search-box">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#606080" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input type="text" placeholder="Search items, categories…" value={search} onChange={e => setSearch(e.target.value)}/>
          </div>
          <select className="sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
            <option value="expiry-asc">Expiry: Soonest</option>
            <option value="expiry-desc">Expiry: Latest</option>
            <option value="name-asc">Name: A–Z</option>
            <option value="added-desc">Recently Added</option>
          </select>
        </div>

        {/* FILTER CHIPS */}
        <div className="filter-chips">
          {[
            { f: 'all',     label: 'All items',     count: items.length },
            { f: 'safe',    label: 'Safe',           count: stats.safe,    dot: 'var(--green)' },
            { f: 'warn',    label: 'Expiring soon',  count: stats.warn,    dot: 'var(--yellow)' },
            { f: 'expired', label: 'Expired',        count: stats.expired, dot: 'var(--red)' },
          ].map(c => (
            <div key={c.f} className={`chip${activeFilter === c.f && !activeCat ? ' on' : ''}`} onClick={() => handleChipFilter(c.f)}>
              {c.dot && <span className="chip-dot" style={{ background: c.dot }}></span>}
              <span>{c.label}</span>
              <span className="chip-count">{c.count}</span>
            </div>
          ))}
          {CAT_CHIPS.map(cat => (
            <div key={cat} className={`chip${activeCat === cat ? ' on' : ''}`} onClick={() => handleCatFilter(cat)}>
              {CAT_ICONS[cat]} {cat}
            </div>
          ))}
        </div>

        {/* SECTION HEADER */}
        <div className="section-header">
          <div className="section-title">{sectionTitle}</div>
          <div className="item-count-pill">{filtered.length} item{filtered.length !== 1 ? 's' : ''}</div>
        </div>

        {/* GRID */}
        <div className="grid">
          {loading ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <div className="loading-text">Loading your items…</div>
            </div>
          ) : error ? (
            <div className="error-state">
              <div className="error-icon">⚠️</div>
              <div className="error-msg">{error}</div>
              <button className="retry-btn" onClick={loadItems}>Retry</button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">📭</div>
              <div className="empty-title">Nothing here</div>
              <div className="empty-sub">{search ? 'No items match your search.' : 'Add your first item using the + button.'}</div>
            </div>
          ) : (
            filtered.map(item => (
              <ItemCard key={item._id} item={item} onEdit={handleEdit} onDelete={handleDelete}/>
            ))
          )}
        </div>
      </main>

      {/* BOTTOM NAV */}
      <nav className="bottom-nav">
        <button className={`nav-btn${!modalOpen && !panelOpen ? ' on' : ''}`} onClick={() => { setModalOpen(false); setPanelOpen(false); }}>
          <div className="nav-ico">🏠</div><div className="nav-lbl">Home</div>
        </button>
        <button className="nav-btn" onClick={() => setPanelOpen(true)}>
          <div className="nav-ico">🔔</div><div className="nav-lbl">Alerts</div>
        </button>
        <div className="fab-zone">
          <button className="fab" onClick={() => { setEditItem(null); setModalOpen(true); }}>+</button>
        </div>
        <button className="nav-btn" onClick={() => { setEditItem(null); setModalOpen(true); }}>
          <div className="nav-ico">📷</div><div className="nav-lbl">Scan</div>
        </button>
        <button className={`nav-btn${activeFilter === 'expired' ? ' on' : ''}`} onClick={() => handleChipFilter('expired')}>
          <div className="nav-ico">⚠️</div><div className="nav-lbl">Expired</div>
        </button>
      </nav>

      <AddItemModal isOpen={modalOpen} onClose={() => { setModalOpen(false); setEditItem(null); }}
        onSave={handleSave} editItem={editItem} loading={saving}/>
      <AlertsPanel isOpen={panelOpen} onClose={() => setPanelOpen(false)} items={items}/>
      <ToastContainer toasts={toasts}/>
    </>
  );
}
