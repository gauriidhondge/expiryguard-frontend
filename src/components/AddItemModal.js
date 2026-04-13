import React, { useState, useEffect, useRef } from 'react';
import { EMOJIS, CAT_EMOJI, CATEGORIES, parseOCRText } from '../utils';

export default function AddItemModal({ isOpen, onClose, onSave, editItem, loading }) {
  const [tab, setTab] = useState('manual');

  // Manual fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Food');
  const [mfgDate, setMfgDate] = useState('');
  const [expDate, setExpDate] = useState('');
  const [selEmoji, setSelEmoji] = useState('📦');
  const [productImage, setProductImage] = useState('');  // base64 product photo
  const [errors, setErrors] = useState({});

  // Camera tab
  const [camName, setCamName] = useState('');
  const [camMfg, setCamMfg] = useState('');
  const [camExp, setCamExp] = useState('');
  const [camLog, setCamLog] = useState('Switch to this tab to activate the camera.');
  const [camStatus, setCamStatus] = useState('idle'); // idle | active | scanning | done
  const [cameraStream, setCameraStream] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  // Upload tab
  const [uName, setUName] = useState('');
  const [uMfg, setUMfg] = useState('');
  const [uExp, setUExp] = useState('');
  const [ocrLog, setOcrLog] = useState('Waiting for image…');
  const [previewSrc, setPreviewSrc] = useState('');

  // Reset when modal opens/closes
  useEffect(() => {
    if (!isOpen) { stopCamera(); return; }
    if (editItem) {
      setName(editItem.name || '');
      setCategory(editItem.category || 'Food');
      setMfgDate(editItem.mfgDate || '');
      setExpDate(editItem.expDate || '');
      setSelEmoji(editItem.icon || CAT_EMOJI[editItem.category] || '📦');
      setProductImage(editItem.productImage || '');
    } else {
      setName(''); setCategory('Food'); setMfgDate(''); setExpDate('');
      setSelEmoji('📦'); setProductImage('');
    }
    setErrors({});
    setTab('manual');
    setCamName(''); setCamMfg(''); setCamExp('');
    setUName(''); setUMfg(''); setUExp('');
    setPreviewSrc('');
    setOcrLog('Waiting for image…');
    setCamLog('Switch to this tab to activate the camera.');
    setCamStatus('idle');
  }, [isOpen, editItem]);

  // ── Camera helpers ────────────────────────────────────────────────────────
  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamStatus('idle');
  };

  const startCamera = async () => {
    if (cameraStream) return;
    setCamLog('⏳ Requesting camera access…');
    setCamStatus('idle');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamLog('✅ Camera ready — aim at the product label and tap Capture & Scan.');
      setCamStatus('active');
    } catch (err) {
      setCamLog(`❌ Camera error: ${err.message}. Allow camera access or use Upload tab.`);
    }
  };

  const captureAndScan = async () => {
    if (!cameraStream || !videoRef.current || !canvasRef.current) {
      setCamLog('❌ Camera not active.');
      return;
    }
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    canvas.getContext('2d').drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    setCamLog('⏳ Processing image with OCR engine…');
    setCamStatus('scanning');
    runOCR(dataUrl, setCamLog, setCamName, setCamMfg, setCamExp, () => setCamStatus('done'));
  };

  // ── OCR Engine ────────────────────────────────────────────────────────────
  const runOCR = (imgData, setLog, setNameFn, setMfgFn, setExpFn, onDone) => {
    if (typeof window.Tesseract !== 'undefined') {
      window.Tesseract.recognize(imgData, 'eng', {
        logger: m => {
          if (m.status === 'recognizing text') {
            setLog(`⏳ Recognizing… ${Math.round(m.progress * 100)}%`);
          }
        }
      })
        .then(({ data: { text } }) => {
          const result = parseOCRText(text);
          let out = [];
          if (result.expDate) { setExpFn(result.expDate); out.push(`✅ Expiry: ${result.expDate}`); }
          if (result.mfgDate) { setMfgFn(result.mfgDate); out.push(`✅ Mfg: ${result.mfgDate}`); }
          if (result.nameGuess) { setNameFn(result.nameGuess); out.push(`💡 Name guess: ${result.nameGuess}`); }
          if (out.length) {
            setLog(out.join('\n') + '\n\nReview and adjust fields below if needed.');
          } else {
            setLog(`ℹ️ No dates detected automatically.\nRaw text snippet: "${text.substring(0, 150).trim()}"\n\nPlease fill in dates manually.`);
          }
          if (onDone) onDone();
        })
        .catch(err => {
          setLog(`❌ OCR failed: ${err.message}. Please enter dates manually.`);
          if (onDone) onDone();
        });
    } else {
      setTimeout(() => {
        setLog('⚠️ Tesseract.js not loaded.\nAdd this to public/index.html:\n<script src="https://cdn.jsdelivr.net/npm/tesseract.js@4/dist/tesseract.min.js"></script>\nThen refresh and retry.');
        if (onDone) onDone();
      }, 800);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setPreviewSrc(ev.target.result);
      setOcrLog('⏳ Running OCR on uploaded image…');
      runOCR(ev.target.result, setOcrLog, setUName, setUMfg, setUExp, null);
    };
    reader.readAsDataURL(file);
  };

  // Product image for manual tab
  const handleProductImageUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > 3 * 1024 * 1024) { alert('Image must be under 3MB'); return; }
    const reader = new FileReader();
    reader.onload = ev => setProductImage(ev.target.result);
    reader.readAsDataURL(file);
  };

  // ── Validation & Save ─────────────────────────────────────────────────────
  const validate = (n, exp) => {
    const e = {};
    if (!n.trim()) e.name = 'Item name is required';
    if (!exp) e.expDate = 'Expiry date is required';
    return e;
  };

  const handleSave = () => {
    let payload = {};
    if (tab === 'manual') {
      const errs = validate(name, expDate);
      if (Object.keys(errs).length) { setErrors(errs); return; }
      payload = { name, category, mfgDate, expDate, icon: selEmoji, productImage };
    } else if (tab === 'scan') {
      const errs = validate(camName, camExp);
      if (Object.keys(errs).length) { setErrors(errs); return; }
      payload = { name: camName, category: 'Other', mfgDate: camMfg, expDate: camExp, icon: '📷', productImage: '' };
    } else {
      const errs = validate(uName, uExp);
      if (Object.keys(errs).length) { setErrors(errs); return; }
      payload = { name: uName, category: 'Other', mfgDate: uMfg, expDate: uExp, icon: '🖼', productImage: previewSrc };
    }
    onSave(payload, editItem?._id || null);
  };

  const handleClose = () => { stopCamera(); onClose(); };
  const switchTab = (t) => {
    setTab(t);
    setErrors({});
    if (t === 'scan') startCamera();
    else stopCamera();
  };

  if (!isOpen) return null;

  return (
    <div className="overlay on" onClick={(e) => { if (e.target.classList.contains('overlay')) handleClose(); }}>
      <div className="sheet">
        <div className="sheet-drag" />
        <div className="sheet-head">
          <div className="sheet-title">{editItem ? 'Edit Item' : 'Add New Item'}</div>
          <div className="sheet-sub">Track manufacturing &amp; expiry dates</div>
        </div>

        <div className="tab-bar">
          <button className={`tab-btn${tab==='manual'?' on':''}`} onClick={() => switchTab('manual')}>✏️ Manual</button>
          <button className={`tab-btn${tab==='scan'?' on':''}`}   onClick={() => switchTab('scan')}>📷 Camera</button>
          <button className={`tab-btn${tab==='upload'?' on':''}`} onClick={() => switchTab('upload')}>🖼 Upload</button>
        </div>

        <div className="form-body">

          {/* ── MANUAL TAB ─────────────────────────────────── */}
          {tab === 'manual' && (<>
            <div className="fg">
              <label>Item Name *</label>
              <input
                type="text" value={name}
                onChange={e => { setName(e.target.value); setErrors(err => ({...err, name: ''})); }}
                placeholder="e.g. Amul Milk, Paracetamol…"
                className={errors.name ? 'input-err' : ''}
                autoComplete="off"
              />
              {errors.name && <div className="field-error">{errors.name}</div>}
            </div>

            <div className="fg">
              <label>Category</label>
              <select value={category} onChange={e => setCategory(e.target.value)}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="fg-row">
              <div className="fg">
                <label>Manufacturing Date</label>
                <input type="date" value={mfgDate} onChange={e => setMfgDate(e.target.value)} />
              </div>
              <div className="fg">
                <label>Expiry Date *</label>
                <input
                  type="date" value={expDate}
                  onChange={e => { setExpDate(e.target.value); setErrors(err => ({...err, expDate: ''})); }}
                  className={errors.expDate ? 'input-err' : ''}
                />
                {errors.expDate && <div className="field-error">{errors.expDate}</div>}
              </div>
            </div>

            {/* Product image upload */}
            <div className="fg">
              <label>Product Photo <span style={{color:'var(--text3)',fontWeight:400}}>(optional)</span></label>
              <div className="product-img-zone" onClick={() => document.getElementById('prod-img-input').click()}>
                {productImage ? (
                  <div style={{position:'relative',display:'inline-block'}}>
                    <img src={productImage} alt="product" className="product-img-preview" />
                    <button className="product-img-remove" onClick={e => { e.stopPropagation(); setProductImage(''); }}
                      title="Remove">✕</button>
                  </div>
                ) : (
                  <div className="product-img-placeholder">
                    <span style={{fontSize:'2rem'}}>📸</span>
                    <span style={{fontSize:'.8rem',color:'var(--text3)'}}>Tap to add product photo</span>
                  </div>
                )}
                <input id="prod-img-input" type="file" accept="image/*" style={{display:'none'}}
                  onChange={handleProductImageUpload} />
              </div>
            </div>

            <div className="fg">
              <label>Icon</label>
              <div className="emoji-grid">
                {EMOJIS.map(e => (
                  <div key={e} className={`emoji-opt${selEmoji===e?' on':''}`} onClick={() => setSelEmoji(e)}>{e}</div>
                ))}
              </div>
            </div>
          </>)}

          {/* ── CAMERA TAB ─────────────────────────────────── */}
          {tab === 'scan' && (<>
            <div className="cam-wrapper">
              <div className="cam-container">
                <video ref={videoRef} className="cam-video" autoPlay muted playsInline />
                {/* Corner guides */}
                <div className="cam-corner tl"/><div className="cam-corner tr"/>
                <div className="cam-corner bl"/><div className="cam-corner br"/>
                {/* Scan line */}
                <div className={`cam-scanline${camStatus==='active'?' active':''}`} />
                {/* Overlay hint */}
                {camStatus === 'idle' && (
                  <div className="cam-overlay-hint">
                    <div style={{fontSize:'2rem',marginBottom:8}}>📷</div>
                    <div>Camera initializing…</div>
                  </div>
                )}
              </div>
              <div className="cam-btn-row">
                <button className="cam-btn"
                  onClick={captureAndScan}
                  disabled={camStatus !== 'active'}
                >
                  {camStatus === 'scanning' ? '⏳ Scanning…' : '📸 Capture & Scan'}
                </button>
                <button className="cam-btn secondary" onClick={stopCamera}>■ Stop</button>
              </div>
            </div>
            <canvas ref={canvasRef} style={{display:'none'}}/>

            <div className={`ocr-log ${camStatus==='done'?'ocr-done':''}`}>
              {camLog}
            </div>

            {/* OCR tips */}
            <div className="ocr-tips">
              <strong>📌 Tips for best results:</strong>
              <ul>
                <li>Hold steady, ensure good lighting</li>
                <li>Aim at "Exp:", "Best Before", or "MFG" text</li>
                <li>Supports: DD/MM/YYYY, MM/YYYY, Month Year</li>
              </ul>
            </div>

            <div className="fg">
              <label>Detected / Enter Name</label>
              <input type="text" value={camName} onChange={e => setCamName(e.target.value)} placeholder="Item name" className={errors.name?'input-err':''}/>
              {errors.name && <div className="field-error">{errors.name}</div>}
            </div>
            <div className="fg-row">
              <div className="fg"><label>Mfg Date</label><input type="date" value={camMfg} onChange={e => setCamMfg(e.target.value)}/></div>
              <div className="fg">
                <label>Exp Date *</label>
                <input type="date" value={camExp} onChange={e => { setCamExp(e.target.value); setErrors(er=>({...er,expDate:''})); }} className={errors.expDate?'input-err':''}/>
                {errors.expDate && <div className="field-error">{errors.expDate}</div>}
              </div>
            </div>
          </>)}

          {/* ── UPLOAD TAB ─────────────────────────────────── */}
          {tab === 'upload' && (<>
            <div className="file-zone" onClick={() => document.getElementById('ocr-upload').click()}>
              <input id="ocr-upload" type="file" accept="image/*" style={{display:'none'}} onChange={handleFileUpload}/>
              {previewSrc ? (
                <img src={previewSrc} alt="preview" style={{maxHeight:160,borderRadius:10,objectFit:'cover',display:'block',margin:'0 auto'}}/>
              ) : (
                <>
                  <div style={{fontSize:'2.5rem',marginBottom:'.5rem'}}>🖼</div>
                  <div style={{fontSize:'.85rem',color:'var(--text3)'}}>
                    <strong style={{color:'var(--gold)'}}>Click to upload</strong> or drag & drop
                  </div>
                  <div style={{fontSize:'.72rem',color:'var(--text3)',marginTop:4}}>JPG, PNG — scans for dates automatically</div>
                  <div className="ocr-format-pills">
                    {['DD/MM/YYYY','MM/YYYY','Best Before N months','Use within N days','Jan 2025'].map(f=>(
                      <span key={f} className="ocr-format-pill">{f}</span>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="ocr-log">{ocrLog}</div>

            <div className="fg">
              <label>Detected / Enter Name</label>
              <input type="text" value={uName} onChange={e => setUName(e.target.value)} placeholder="Item name" className={errors.name?'input-err':''}/>
              {errors.name && <div className="field-error">{errors.name}</div>}
            </div>
            <div className="fg-row">
              <div className="fg"><label>Mfg Date</label><input type="date" value={uMfg} onChange={e => setUMfg(e.target.value)}/></div>
              <div className="fg">
                <label>Exp Date *</label>
                <input type="date" value={uExp} onChange={e => { setUExp(e.target.value); setErrors(er=>({...er,expDate:''})); }} className={errors.expDate?'input-err':''}/>
                {errors.expDate && <div className="field-error">{errors.expDate}</div>}
              </div>
            </div>
          </>)}

        </div>{/* form-body */}

        <div className="sheet-footer">
          <button className="btn-cancel" onClick={handleClose}>Cancel</button>
          <button className="btn-save" onClick={handleSave} disabled={loading}>
            {loading ? 'Saving…' : (editItem ? 'Update Item' : 'Save Item')}
          </button>
        </div>
      </div>
    </div>
  );
}
