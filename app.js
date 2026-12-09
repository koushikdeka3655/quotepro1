const byId = (id) => document.getElementById(id);
const escapeHtml = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escapeXml = (v) => escapeHtml(v).replace(/'/g, '&apos;');
const cloneData = (obj) => JSON.parse(JSON.stringify(obj));
const formatMoney = (n) => Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatDate = (iso) => {
  if (!iso || typeof iso !== 'string') return '';
  const p = iso.split('-');
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : iso;
};
const parseSpecLines = (text) => !text ? [] : String(text).replace(/\r\n/g, '\n').replace(/\s*[•●▪➢➤✔✓]\s*/g, '\n').split('\n').map((l) => l.trim().replace(/^[-*–—>]+\s+/, '').trim()).filter(Boolean);
const generateId = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);

const STORAGE_KEY = 'quotepro_db_v1';
const FIRESTORE_DOC_LIMIT = 850000;
let firestoreDb = null, activePreviewId = null, lastLocalWriteTime = 0, hasSeededCloud = false, toastTimer = null;

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCRAs4iyBAl0GqrljfXAZGJUKBo9Cr_Z9o',
  authDomain: 'quote-pro-a5458.firebaseapp.com',
  projectId: 'quote-pro-a5458',
  storageBucket: 'quote-pro-a5458.firebasestorage.app',
  messagingSenderId: '1002877614065',
  appId: '1:1002877614065:web:aeca1736f98060ee6ab650'
};

try {
  if (typeof firebase !== 'undefined') {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    firestoreDb = firebase.firestore();
    firestoreDb.enablePersistence({ synchronizeTabs: true }).catch(() => {});
  }
} catch (err) {
  console.warn('Firebase init skipped:', err);
}

const BASE_FORMATS = {
  fitness_first: '1. Fitness First (Photo+Red)',
  lifestyle_gst: '2. Life Style (Comm P1 + Basic+GST)',
  lifestyle_commercial: '3. Life Style (Commercial 5-Col)',
  ss_enterprises: '4. S. S. Enterprises (Inline)',
  fitness_first_table: '5. Fitness First (1-Page 6-Col)'
};

const PRESETS = {
  fitness_first: {
    company_name: 'Fitness First',
    certification: 'AN ISO 9001-2015 CERTIFIED COMPANY',
    tagline: '(A House of Quality Sports Equipment & Infrastructure, Wheelchair & Medical Equipment, Fitness & Wellness, Momentoes & Sports wears, Physiotherapy & Rehab Equipment)',
    gstin: '18CJHPS5618G5ZQ', phone: '94350-16079', email: 'fitnessgurughy@gmail.com', address: '', website: '',
    header_title_color: '#dc0000', header_info_color: '#1e4e8c', header_title_size: 42, signatory_label: 'Proprietor', page1_footer_text: '',
    default_cover: 'M/s Fitness First, Based at Guwahati, having a regional presence offering wide range of world Class imported Fitness & Sports equipments.\n\nM/s Fitness First has in house exclusive Sales, Service Maintenance Customer Care and reliable Customer Service with 15 years of expertise.',
    default_why: 'Superior quality goods.\nTime Delivery.\nCheaper rates.\nAvailability of Stocks.\nBest Performance.\nLong Term services to users.',
    default_terms: 'GST 18% INCLUSIVE\nFREIGHT: FOR GUWAHATI\nDELIVERY TIME 7 TO 10 DAYS\nPRICES ARE VALID FOR 30 DAYS ONLY'
  },
  lifestyle: {
    company_name: 'Life Style Fitness Co.',
    certification: 'IMPORTER ■ MANUFACTURE ■ WHOLESALER ■ RETAILER',
    tagline: 'Suraj Nagar, Sixmile, G. S. Road, Guwahati - 781022',
    gstin: '18AAEFL2501P2Z6', phone: '84860 27941, 94350 16079', email: 'lifestyleghy@gmail.com', address: 'Suraj Nagar, Sixmile, G. S. Road, Guwahati - 781022', website: 'www.lifestyle-fitness.in',
    header_title_color: '#163a84', header_info_color: '#163a84', header_title_size: 34, signatory_label: 'FOR LIFESTYLE FITNESS', page1_footer_text: '',
    default_cover: 'Reference to your quotation for supply of Sports Equipment, We, M/s, LIFESTYLE FITNESS having its registered Office at Mukunda Bhawan, Sixmile, G.S Road, Guwahati – 781022, Assam submitting quotation for the same.',
    default_why: '',
    default_terms: 'Quoted prices are valid for 120 days from the last date of submission of bid\nGoods will be delivered within 45 after the date of receiving Work/Supply Order.\nTransportation Charges inclusive.\nWarranty will be provided on company norms'
  },
  ss_enterprises: {
    company_name: 'M/s. S. S. ENTERPRISES',
    certification: 'An ISO Certified Enterprise',
    tagline: 'LALUNG GAON, OPP. NPS ROAD, N. H.-37, LOKHRA, GUWAHATI-781035 (ASSAM)',
    gstin: '18AMWPK5910H1ZM', phone: '+91 8403001544', email: 'fitness.ssenterprises@gmail.com', address: 'LALUNG GAON, OPP. NPS ROAD, N. H.-37, LOKHRA, GUWAHATI-781035 (ASSAM)', website: '',
    header_title_color: '#cc0000', header_info_color: '#111111', header_title_size: 30, signatory_label: 'FOR SS ENTERPRISE', page1_footer_text: '',
    default_cover: 'With due respect I would like to inform you that as per your requirement for Quotation for Supply of Sports Items, We hereby quoted and submitting our lowest and your satisfactory price for your kind consideration, which are mention below –',
    default_why: '',
    default_terms: 'Prices are valid for 3 months\nDelivery : 90 Days\nFreight Extra'
  }
};

function createDefaultSettings() {
  return {
    default_format: 'fitness_first', app_name: 'QuotePro', app_sub: 'Business Quotation Suite',
    ...PRESETS.fitness_first,
    bank_details: 'State Bank of India | A/C: 30124567890 | IFSC: SBIN0000078 | Guwahati Main',
    header_align: 'left', header_font: "Georgia, 'Times New Roman', serif",
    logo_data: '', banner_data: '', page1_header_height: 145, product_photo_size: 220, stamp_data: '', page1_footer_data: '', page1_footer_height: 95, custom_formats: []
  };
}

function createDefaultDatabase() {
  const s = createDefaultSettings();
  return {
    settings: s,
    customers: [{ id: 1, name: 'NRC', company_name: 'NEEPCO LTD, AP', address: 'Dikrang Power House, PLHPS\nNEEPCO LTD, AP', gstin: '12AAACN9991J4ZO', phone: '98640-11223', email: 'nrc.plhps@neepco.co.in' }],
    quotations: [{
      id: 1, format: 'fitness_first', quotation_number: 'QT-2026-0001', customer_id: 1, quotation_date: '2026-11-19', valid_until: '', reference_no: '',
      subject: 'Quotation for sports equipments', section_heading: 'GYM EQUIPMENT SECTION', status: 'Sent', tax_mode: 'inclusive', supply_type: 'inter', photo_size: 220,
      header_override: { title: s.company_name, certification: s.certification, tagline: s.tagline, gstin: s.gstin, phone: s.phone, email: s.email, addr_web: '', banner_data: '', no_banner: false, footer_data: '', no_footer: false, footer_text: '' },
      cover_intro: s.default_cover, why_us: s.default_why, terms: s.default_terms, notes: '', shipping_charges: 0, additional_charges: 0,
      subtotal: 58470, total_discount: 0, taxable_amount: 49550.85, cgst_total: 0, sgst_total: 0, igst_total: 8919.15, grand_total: 58470,
      amount_in_words: 'FIFTY EIGHT THOUSAND FOUR HUNDRED SEVENTY RUPEES ONLY',
      items: [
        { sl_no: 1, product_name: 'STAG GLOBAL Championship Roll-On TT Table (22mm)', description: 'Top Thickness 22 mm\nMaterial Laminated Particle Board\nCertification TTFI Approved', mrp: 52100, quantity: 1, unit: 'NOS', unit_price: 52100, discount_percent: 0, gst_rate: 18, basic_amount: 44152.54, gst_amount: 7947.46, line_total: 52100, image_data: '', photo_size: '' },
        { sl_no: 2, product_name: 'Stag Iconic 4 Star TT Racquet', description: 'I.T.T.F Approved Wooden Frame', mrp: 1300, quantity: 4, unit: 'NOS', unit_price: 1300, discount_percent: 0, gst_rate: 18, basic_amount: 4406.78, gst_amount: 793.22, line_total: 5200, image_data: '', photo_size: '' },
        { sl_no: 3, product_name: 'STAG Iconic Supreme TT Balls', description: 'ABS Material | 40mm', mrp: 195, quantity: 6, unit: 'NOS', unit_price: 195, discount_percent: 0, gst_rate: 18, basic_amount: 991.53, gst_amount: 178.47, line_total: 1170, image_data: '', photo_size: '' }
      ]
    }]
  };
}

function loadLocalDatabase() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    return { settings: { ...createDefaultSettings(), ...(parsed.settings || {}) }, customers: Array.isArray(parsed.customers) ? parsed.customers : [], quotations: Array.isArray(parsed.quotations) ? parsed.quotations : [] };
  } catch {
    return createDefaultDatabase();
  }
}

function saveLocalDatabase(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (err) { console.warn('LocalStorage write failed:', err); }
}

let db = loadLocalDatabase();

const getCustomFormats = () => (Array.isArray(db.settings.custom_formats) ? db.settings.custom_formats : []);
function getAllFormatMap() {
  const map = { ...BASE_FORMATS };
  getCustomFormats().forEach((fmt) => { if (fmt && fmt.id) map[fmt.id] = fmt.name || fmt.id; });
  return map;
}
const getFormatLabel = (key) => getAllFormatMap()[key] || BASE_FORMATS.fitness_first;
const normalizeFormat = (key) => (!key ? 'fitness_first' : key === 'lifestyle_gym' ? 'lifestyle_gst' : getAllFormatMap()[key] ? key : 'fitness_first');

function refreshFormatSelects() {
  const map = getAllFormatMap();
  const opts = Object.entries(map).map(([k, v]) => `<option value="${escapeHtml(k)}">${escapeHtml(v)}</option>`).join('');
  ['qFormat', 'previewFormatSelect', 'setDefaultFormat'].forEach((id) => {
    const el = byId(id);
    if (!el) return;
    const cur = el.value;
    el.innerHTML = opts;
    if (cur && map[cur]) el.value = cur;
  });
  renderCustomFormatsList();
}

function showToast(msg) {
  const el = byId('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2800);
}

function updateSyncStatus(state, text, diagnostic = '') {
  const label = `${state === 'ok' ? '● ' : '○ '}${text || { ok: 'Live Sync', syncing: 'Syncing...', error: 'Sync Error' }[state] || 'Offline'}`;
  ['syncStatusPill', 'topSyncBadge'].forEach((id) => { const el = byId(id); if (el) el.textContent = label; });
  if (diagnostic && byId('syncDiagText')) byId('syncDiagText').textContent = diagnostic;
}

function shrinkDataUrl(dataUrl, maxDim = 420, quality = 0.72) {
  return new Promise((resolve) => {
    if (!dataUrl || dataUrl.length < 40000) return resolve(dataUrl);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(maxDim / (img.width || maxDim), maxDim / (img.height || maxDim), 1);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * s));
      c.height = Math.max(1, Math.round(img.height * s));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function prepareSettingsForCloud(settings) {
  const copy = cloneData(settings);
  if (JSON.stringify(copy).length > FIRESTORE_DOC_LIMIT) {
    if (copy.banner_data) copy.banner_data = await shrinkDataUrl(copy.banner_data, 700, 0.7);
    if (copy.page1_footer_data) copy.page1_footer_data = await shrinkDataUrl(copy.page1_footer_data, 700, 0.7);
    if (copy.logo_data) copy.logo_data = await shrinkDataUrl(copy.logo_data, 260, 0.7);
    if (copy.stamp_data) copy.stamp_data = await shrinkDataUrl(copy.stamp_data, 300, 0.7);
  }
  return copy;
}

async function prepareQuoteForCloud(quote) {
  const copy = cloneData(quote);
  if (JSON.stringify(copy).length > FIRESTORE_DOC_LIMIT) {
    if (copy.header_override?.banner_data) copy.header_override.banner_data = await shrinkDataUrl(copy.header_override.banner_data, 700, 0.7);
    if (copy.header_override?.footer_data) copy.header_override.footer_data = await shrinkDataUrl(copy.header_override.footer_data, 700, 0.7);
    for (const item of copy.items || []) {
      if (item.image_data && item.image_data.startsWith('data:')) item.image_data = await shrinkDataUrl(item.image_data, 360, 0.66);
    }
  }
  return copy;
}

function handleFirestoreError(err) {
  const code = err?.code || 'error';
  updateSyncStatus('error', code === 'permission-denied' ? 'Rules Error' : 'Sync Error', code === 'permission-denied' ? 'Firestore Rules Denied (Update rules in Firebase Console)' : `Cloud Error (${code})`);
  if (code === 'permission-denied') showToast('Firebase Permission Denied! Update Firestore Rules.');
}

async function saveSettingsToCloud(settings) {
  lastLocalWriteTime = Date.now();
  saveLocalDatabase(db);
  if (!firestoreDb) return;
  try {
    updateSyncStatus('syncing', 'Syncing...');
    await firestoreDb.collection('quotepro_settings').doc('main').set({ ...await prepareSettingsForCloud(settings), _updatedAt: Date.now() });
    updateSyncStatus('ok', 'Live Sync', 'Connected & synced');
  } catch (err) { handleFirestoreError(err); }
}

async function saveCustomerToCloud(customer) {
  lastLocalWriteTime = Date.now();
  saveLocalDatabase(db);
  if (!firestoreDb) return;
  try {
    updateSyncStatus('syncing', 'Syncing...');
    await firestoreDb.collection('quotepro_customers').doc(String(customer.id)).set({ ...cloneData(customer), _updatedAt: Date.now() });
    updateSyncStatus('ok', 'Live Sync');
  } catch (err) { handleFirestoreError(err); }
}

async function deleteCustomerFromCloud(id) {
  lastLocalWriteTime = Date.now();
  saveLocalDatabase(db);
  if (!firestoreDb) return;
  try { await firestoreDb.collection('quotepro_customers').doc(String(id)).delete(); updateSyncStatus('ok', 'Live Sync'); } catch (err) { handleFirestoreError(err); }
}

async function saveQuotationToCloud(quote) {
  lastLocalWriteTime = Date.now();
  saveLocalDatabase(db);
  if (!firestoreDb) return;
  try {
    updateSyncStatus('syncing', 'Syncing...');
    await firestoreDb.collection('quotepro_quotations').doc(String(quote.id)).set({ ...await prepareQuoteForCloud(quote), _updatedAt: Date.now() });
    updateSyncStatus('ok', 'Live Sync', 'Connected & synced');
  } catch (err) { handleFirestoreError(err); showToast(`Cloud save failed: ${err.code || 'error'}`); }
}

async function deleteQuotationFromCloud(id) {
  lastLocalWriteTime = Date.now();
  saveLocalDatabase(db);
  if (!firestoreDb) return;
  try { await firestoreDb.collection('quotepro_quotations').doc(String(id)).delete(); updateSyncStatus('ok', 'Live Sync'); } catch (err) { handleFirestoreError(err); }
}

function refreshActiveViews(isRemote) {
  applyBrand();
  refreshFormatSelects();
  if (byId('view-dashboard').classList.contains('active')) renderDashboard();
  if (byId('view-quotations').classList.contains('active')) renderQuotationsTable();
  if (byId('view-customers').classList.contains('active')) renderCustomersTable();
  if (byId('view-preview').classList.contains('active')) renderActivePreview();
  if (byId('view-generator').classList.contains('active')) {
    populateCustomerDropdown(byId('qCustomerId').value);
    populateGeneratorSyncDropdown();
  }
  if (isRemote && Date.now() - lastLocalWriteTime > 2000) showToast('Live update synced');
}

async function forceCloudSync() {
  if (!firestoreDb) return showToast('Firebase unavailable');
  updateSyncStatus('syncing', 'Force Syncing...');
  try {
    const fetchRef = (ref) => ref.get({ source: 'server' }).catch(() => ref.get());
    const [sSnap, cSnap, qSnap] = await Promise.all([
      fetchRef(firestoreDb.collection('quotepro_settings').doc('main')),
      fetchRef(firestoreDb.collection('quotepro_customers')),
      fetchRef(firestoreDb.collection('quotepro_quotations'))
    ]);
    if (sSnap.exists) db.settings = { ...createDefaultSettings(), ...sSnap.data() }; else await saveSettingsToCloud(db.settings);
    if (!cSnap.empty) db.customers = cSnap.docs.map((d) => d.data()).sort((a, b) => b.id - a.id); else for (const c of db.customers) await saveCustomerToCloud(c);
    if (!qSnap.empty) db.quotations = qSnap.docs.map((d) => d.data()).sort((a, b) => b.id - a.id); else for (const q of db.quotations) await saveQuotationToCloud(q);
    saveLocalDatabase(db);
    if (byId('view-settings').classList.contains('active')) populateSettingsForm();
    refreshActiveViews(false);
    updateSyncStatus('ok', 'Live Sync', `Synced ${new Date().toLocaleTimeString()} (${db.quotations.length} quotes)`);
    showToast('Cloud sync complete!');
  } catch (err) { handleFirestoreError(err); showToast('Sync failed'); }
}

function startCloudSync() {
  if (!firestoreDb) return updateSyncStatus('error', 'Offline', 'Using LocalStorage');
  updateSyncStatus('syncing', 'Connecting...');
  Promise.all([
    firestoreDb.collection('quotepro_settings').doc('main').get(),
    firestoreDb.collection('quotepro_customers').limit(1).get(),
    firestoreDb.collection('quotepro_quotations').limit(1).get()
  ]).then(async ([s, c, q]) => {
    if (!s.exists && c.empty && q.empty && !hasSeededCloud) {
      hasSeededCloud = true;
      const batch = firestoreDb.batch();
      batch.set(firestoreDb.collection('quotepro_settings').doc('main'), await prepareSettingsForCloud(db.settings));
      db.customers.forEach((cust) => batch.set(firestoreDb.collection('quotepro_customers').doc(String(cust.id)), cloneData(cust)));
      for (const quote of db.quotations) batch.set(firestoreDb.collection('quotepro_quotations').doc(String(quote.id)), await prepareQuoteForCloud(quote));
      await batch.commit();
    }
  }).catch(handleFirestoreError);

  let initS = true, initC = true, initQ = true;
  firestoreDb.collection('quotepro_settings').doc('main').onSnapshot((snap) => {
    updateSyncStatus('ok', 'Live Sync', `Connected (${db.quotations.length} quotes)`);
    if (snap.exists) {
      db.settings = { ...createDefaultSettings(), ...snap.data() };
      saveLocalDatabase(db);
      const remote = !initS && !snap.metadata.hasPendingWrites;
      if (byId('view-settings').classList.contains('active') && remote) populateSettingsForm();
      refreshActiveViews(remote);
    }
    initS = false;
  }, handleFirestoreError);
  firestoreDb.collection('quotepro_customers').onSnapshot((snap) => {
    updateSyncStatus('ok', 'Live Sync');
    if (!snap.empty || !snap.metadata.fromCache) {
      db.customers = snap.docs.map((d) => d.data()).sort((a, b) => b.id - a.id);
      saveLocalDatabase(db);
      refreshActiveViews(!initC && !snap.metadata.hasPendingWrites);
    }
    initC = false;
  }, handleFirestoreError);
  firestoreDb.collection('quotepro_quotations').onSnapshot((snap) => {
    updateSyncStatus('ok', 'Live Sync', `Connected (${snap.size} quotes synced)`);
    if (!snap.empty || !snap.metadata.fromCache) {
      db.quotations = snap.docs.map((d) => d.data()).sort((a, b) => b.id - a.id);
      saveLocalDatabase(db);
      refreshActiveViews(!initQ && !snap.metadata.hasPendingWrites);
    }
    initQ = false;
  }, handleFirestoreError);
}

function exportFullBackup() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `QuotePro_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Backup exported');
}

function importFullBackup(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const p = JSON.parse(ev.target.result);
      if (!p.settings || !Array.isArray(p.quotations)) return alert('Invalid backup JSON file.');
      db = { settings: { ...createDefaultSettings(), ...p.settings }, customers: Array.isArray(p.customers) ? p.customers : [], quotations: p.quotations };
      saveLocalDatabase(db);
      if (firestoreDb) {
        await saveSettingsToCloud(db.settings);
        for (const c of db.customers) await saveCustomerToCloud(c);
        for (const q of db.quotations) await saveQuotationToCloud(q);
      }
      populateSettingsForm();
      refreshActiveViews(false);
      showToast('Backup restored!');
    } catch { alert('Invalid JSON file.'); }
  };
  reader.readAsText(file);
  input.value = '';
}

function numberToWordsINR(num) {
  let n = Math.round(Number(num) || 0);
  if (n === 0) return 'ZERO RUPEES ONLY';
  const ones = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
  const tens = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];
  const two = (x) => (x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ` ${ones[x % 10]}` : ''));
  const three = (x) => (Math.floor(x / 100) ? `${ones[Math.floor(x / 100)]} HUNDRED ` : '') + (x % 100 ? two(x % 100) : '');
  let res = '';
  const cr = Math.floor(n / 10000000); n %= 10000000;
  const lk = Math.floor(n / 100000); n %= 100000;
  const th = Math.floor(n / 1000); n %= 1000;
  if (cr) res += `${two(cr)} CRORE `;
  if (lk) res += `${two(lk)} LAKH `;
  if (th) res += `${two(th)} THOUSAND `;
  if (n) res += three(n).trim();
  return `${res.trim()} RUPEES ONLY`;
}

function compressImageFile(file, maxDim = 680) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read error'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const r = Math.min(maxDim / (img.width || maxDim), maxDim / (img.height || maxDim), 1);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * r));
        c.height = Math.max(1, Math.round(img.height * r));
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        let out = c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82);
        if (out.length > 240000) {
          ctx.globalCompositeOperation = 'destination-over';
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          out = c.toDataURL('image/jpeg', 0.78);
        }
        resolve(out);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleCompressedImage(input, hiddenId, previewId, refreshPrev, maxDim = 500, flagId = null) {
  const f = input.files[0];
  if (!f) return;
  try {
    const d = await compressImageFile(f, maxDim);
    byId(hiddenId).value = d;
    if (flagId && byId(flagId)) byId(flagId).value = '0';
    if (previewId && byId(previewId)) { byId(previewId).src = d; byId(previewId).style.display = 'block'; }
    if (refreshPrev) updateSettingsHeaderPreview();
  } catch { showToast('Could not load selected image'); }
}

function clearImage(hiddenId, previewId, refreshPrev, flagId = null) {
  byId(hiddenId).value = '';
  if (flagId && byId(flagId)) byId(flagId).value = '1';
  if (previewId && byId(previewId)) { byId(previewId).src = ''; byId(previewId).style.display = 'none'; }
  if (refreshPrev) updateSettingsHeaderPreview();
}

function applyBrand() {
  const s = db.settings, n = s.app_name || 'QuotePro';
  byId('brandTitleText').textContent = n;
  byId('brandSubText').textContent = s.app_sub || 'Business Quotation Suite';
  byId('brandIconText').textContent = n.charAt(0).toUpperCase();
  document.title = `${n} — Quotation Management`;
}

function printQuotationClean() {
  const old = document.title;
  document.title = ' ';
  window.print();
  setTimeout(() => { document.title = old; }, 500);
}

function scalePreview() {
  const stage = byId('previewStage'), wrap = byId('previewContainer');
  if (!stage || !wrap || !byId('view-preview').classList.contains('active')) return;
  wrap.style.transform = 'none';
  wrap.style.width = '';
  stage.style.height = 'auto';
  const avail = stage.clientWidth, fp = wrap.querySelector('.a4-page');
  if (!fp) return;
  const pw = fp.offsetWidth;
  if (avail > 0 && pw > avail) {
    const sc = avail / pw;
    wrap.style.width = `${pw}px`;
    wrap.style.transform = `scale(${sc})`;
    const syncHeight = () => {
      if (!byId('view-preview').classList.contains('active')) return;
      stage.style.height = `${Math.ceil(wrap.scrollHeight * sc)}px`;
    };
    requestAnimationFrame(syncHeight);
    wrap.querySelectorAll('img').forEach((img) => {
      if (!img.complete) img.addEventListener('load', syncHeight, { once: true });
    });
  }
}

function toggleSidebar(force) {
  const s = byId('sidebar'), b = byId('sidebarBackdrop');
  const open = force !== undefined ? force : !s.classList.contains('open');
  s.classList.toggle('open', open);
  b.classList.toggle('open', open);
}

function switchView(view) {
  document.querySelectorAll('.view-section').forEach((sec) => sec.classList.remove('active'));
  byId(`view-${view}`).classList.add('active');
  document.querySelectorAll('.nav-btn, .mob-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));
  byId('topbarTitle').textContent = { dashboard: 'Dashboard', generator: 'Quotation Generator', quotations: 'All Quotations', preview: 'Preview', customers: 'Customers', settings: 'Formats, Header & Sync' }[view] || db.settings.app_name;
  toggleSidebar(false);
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (view === 'dashboard') renderDashboard();
  if (view === 'quotations') renderQuotationsTable();
  if (view === 'customers') renderCustomersTable();
  if (view === 'settings') populateSettingsForm();
  if (view === 'preview') setTimeout(scalePreview, 40);
}

function calculateItemTotals(item, taxMode = 'inclusive') {
  const qty = Number(item.quantity) || 0, price = Number(item.unit_price) || 0, disc = Number(item.discount_percent) || 0, gst = Number(item.gst_rate) || 0;
  const afterDisc = qty * price * (1 - disc / 100);
  let basic, gstAmt, total;
  if (item.basic_amount !== undefined && item.gst_amount !== undefined && item.line_total !== undefined) {
    basic = Number(item.basic_amount); gstAmt = Number(item.gst_amount); total = Number(item.line_total);
  } else if (taxMode === 'inclusive') {
    total = Number(item.line_total ?? afterDisc);
    basic = total / (1 + gst / 100);
    gstAmt = total - basic;
  } else {
    basic = afterDisc;
    gstAmt = basic * (gst / 100);
    total = basic + gstAmt;
  }
  return { basic, gstAmt, total, gst };
}

function getPhotoSize(quote, item) {
  if (item && Number(item.photo_size) > 0) return Number(item.photo_size);
  if (quote && Number(quote.photo_size) > 0) return Number(quote.photo_size);
  return Number(db.settings.product_photo_size) || 220;
}

function resolveHeaderConfig(quote) {
  const s = db.settings, h = (quote && quote.header_override) || {};
  return {
    title: h.title || s.company_name, certification: h.certification ?? s.certification, tagline: h.tagline ?? s.tagline,
    gstin: h.gstin ?? s.gstin, phone: h.phone ?? s.phone, email: h.email ?? s.email,
    addr_web: h.addr_web ?? [s.address, s.website].filter(Boolean).join(' | '),
    title_color: s.header_title_color || '#dc0000', info_color: s.header_info_color || '#1e4e8c',
    title_size: s.header_title_size || 42, align: s.header_align || 'left', font: s.header_font || 'Georgia,serif',
    logo_data: s.logo_data || '',
    banner_data: h.no_banner ? '' : (h.banner_data !== undefined && h.banner_data !== '' ? h.banner_data : s.banner_data || ''),
    header_height: Number(s.page1_header_height) || 145,
    footer_data: h.no_footer ? '' : (h.footer_data !== undefined && h.footer_data !== '' ? h.footer_data : s.page1_footer_data || ''),
    footer_text: h.footer_text !== undefined && h.footer_text !== '' ? h.footer_text : s.page1_footer_text || '',
    footer_height: Number(s.page1_footer_height) || 95
  };
}

function renderLetterheadHtml(cfg) {
  if (cfg.banner_data) return `<img class="lh-banner" src="${cfg.banner_data}" style="max-height:${cfg.header_height}px;" />`;
  const meta = [cfg.gstin ? `GST NO. ${escapeHtml(cfg.gstin)}` : '', cfg.phone ? `Ph. ☎ : ${escapeHtml(cfg.phone)}` : '', cfg.email ? `Email ✉ : ${escapeHtml(cfg.email)}` : ''].filter(Boolean).join(', ');
  return `<div class="lh-hdr ${cfg.align === 'center' ? 'center' : ''}">${cfg.logo_data ? `<img class="lh-logo" src="${cfg.logo_data}" />` : ''}<div style="flex:1;"><div class="lh-title" style="color:${cfg.title_color};font-size:${cfg.title_size}px;font-family:${cfg.font};">${escapeHtml(cfg.title)}</div><div class="lh-sub" style="color:${cfg.info_color};">${cfg.certification ? `<div>${escapeHtml(cfg.certification)}</div>` : ''}${cfg.tagline ? `<div>${escapeHtml(cfg.tagline)}</div>` : ''}${meta}${cfg.addr_web ? `<div style="font-size:11.5px;margin-top:2px;">${escapeHtml(cfg.addr_web)}</div>` : ''}</div></div></div>`;
}

function renderLifestyleHeaderHtml(cfg) {
  if (cfg.banner_data) return `<img class="lh-banner" src="${cfg.banner_data}" style="max-height:${cfg.header_height}px;" />`;
  return `<div class="ls-hdr"><div><div class="ls-title">${escapeHtml(cfg.title)}</div>${cfg.certification ? `<div><span class="ls-bar">■ ${escapeHtml(cfg.certification.replace(/■/g, ' ').trim())}</span></div>` : ''}<div class="ls-addr">${escapeHtml(cfg.tagline || cfg.addr_web)}</div></div><div class="ls-rlogo">${cfg.logo_data ? `<img src="${cfg.logo_data}" />` : `<div style="background:#163a84;color:#fff;font-weight:900;padding:8px 12px;font-size:15px;line-height:1.1;">${escapeHtml(cfg.title.toUpperCase())}</div>`}<div style="font-size:11px;font-weight:700;color:#163a84;margin-top:3px;">An ISO 9001 : 2015</div></div></div>`;
}

function renderSSEnterprisesHeaderHtml(cfg) {
  if (cfg.banner_data) return `<img class="lh-banner" src="${cfg.banner_data}" style="max-height:${cfg.header_height}px;" />`;
  return `<div class="ss-hdr"><div class="ss-meta"><span>${cfg.gstin ? `GSTIN : ${escapeHtml(cfg.gstin)}` : ''}</span><span>${cfg.phone ? `Phone : ${escapeHtml(cfg.phone)}` : ''}</span></div><div class="ss-main">${cfg.logo_data ? `<img style="max-width:65px;max-height:65px;object-fit:contain;" src="${cfg.logo_data}" />` : ''}<div style="flex:1;"><div class="ss-title">${escapeHtml(cfg.title)}</div>${cfg.tagline ? `<div class="ss-sub">${escapeHtml(cfg.tagline)}</div>` : ''}${cfg.email ? `<div class="ss-sub">E-mail : ${escapeHtml(cfg.email)}</div>` : ''}</div></div></div>`;
}

function renderPage1FooterHtml(data, text, height = 95) {
  if (!data && !text) return '';
  return `<div class="p1-foot">${data ? `<img class="p1-foot-img" src="${data}" style="max-height:${height}px;" />` : ''}${text ? `<div class="p1-foot-txt">${escapeHtml(text)}</div>` : ''}</div>`;
}

function renderDashboard() {
  const qs = db.quotations, cnt = { Draft: 0, Sent: 0, Accepted: 0, Rejected: 0, Pending: 0 }, cm = new Date().toISOString().slice(0, 7);
  let tv = 0, mv = 0;
  qs.forEach((q) => {
    cnt[q.status] = (cnt[q.status] || 0) + 1;
    const a = Number(q.grand_total || 0);
    tv += a;
    if ((q.quotation_date || '').startsWith(cm) || qs.length === 1) mv += a;
  });
  byId('dashboardStats').innerHTML = [
    { k: 'Total Quotes', v: qs.length, s: 'All quotes' }, { k: 'Drafts', v: cnt.Draft, s: 'Saved' },
    { k: 'Sent', v: cnt.Sent, s: 'Shared' }, { k: 'Accepted', v: cnt.Accepted, s: 'Approved' },
    { k: 'Rejected', v: cnt.Rejected, s: 'Declined' }, { k: 'Pending', v: cnt.Pending, s: 'Awaiting' },
    { k: 'Total Value', v: `₹${formatMoney(tv)}`, s: 'Cumulative' }, { k: 'Monthly Est.', v: `₹${formatMoney(mv)}`, s: 'Pipeline' }
  ].map((c) => `<div class="stat"><div class="stat-k">${c.k}</div><div class="stat-v">${c.v}</div><div class="stat-s">${c.s}</div></div>`).join('');

  const tot = Math.max(qs.length, 1), sc = { Accepted: '#16a34a', Sent: '#2563eb', Pending: '#d97706', Draft: '#64748b', Rejected: '#dc2626' };
  byId('statusOverview').innerHTML = Object.entries(sc).map(([k, col]) => {
    const c = cnt[k] || 0, p = Math.round((c / tot) * 100);
    return `<div class="bar-item"><div class="bar-head"><span>${k} (${c})</span><span>${p}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${p}%;background:${col};"></div></div></div>`;
  }).join('');

  byId('recentQuotationsBody').innerHTML = [...qs].sort((a, b) => b.id - a.id).slice(0, 6).map((q) => {
    const c = db.customers.find((x) => x.id == q.customer_id) || {};
    return `<tr><td data-label="Quotation #"><strong>${escapeHtml(q.quotation_number)}</strong></td><td data-label="Date">${formatDate(q.quotation_date)}</td><td data-label="Customer">${escapeHtml(c.name || '')}</td><td data-label="Format"><small>${escapeHtml(getFormatLabel(normalizeFormat(q.format)))}</small></td><td data-label="Grand Total"><strong>₹${formatMoney(q.grand_total)}</strong></td><td data-label="Status"><span class="badge badge-${escapeHtml(q.status)}">${escapeHtml(q.status)}</span></td><td class="td-actions"><div class="action-btns"><button class="btn btn-primary btn-sm" onclick="previewQuotation(${q.id})">PDF/Print</button><button class="btn btn-word btn-sm" onclick="downloadWordDocx(${q.id})">Word</button><button class="btn btn-sync btn-sm" onclick="openMultiSyncModal(${q.id})">Sync</button><button class="btn btn-outline btn-sm" onclick="editQuotation(${q.id})">Edit</button></div></td></tr>`;
  }).join('') || '<tr><td colspan="7" style="text-align:center;">No quotations yet.</td></tr>';
  drawMonthlyChart();
}

function drawMonthlyChart() {
  const cv = byId('monthlyChart'), ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
  const parent = cv.parentElement;
  const cs = getComputedStyle(parent);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const w = Math.max(200, Math.floor(parent.clientWidth - padX)), h = 190;
  cv.width = w * dpr; cv.height = h * dpr; cv.style.width = '100%'; cv.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const mm = {}, now = new Date();
  for (let i = 5; i >= 0; i--) mm[new Date(now.getFullYear(), now.getMonth() - i, 1).toISOString().slice(0, 7)] = 0;
  db.quotations.forEach((q) => { const m = (q.quotation_date || '').slice(0, 7); if (m && mm[m] !== undefined) mm[m] += Number(q.grand_total || 0); });
  const ent = Object.entries(mm).sort().slice(-6), maxV = Math.max(...ent.map((e) => e[1]), 1000);
  const pL = 46, pB = 26, pT = 16, pR = 12, cW = w - pL - pR, cH = h - pT - pB, bW = Math.min(38, (cW / ent.length) * 0.55);
  ctx.strokeStyle = '#e2e8f0'; ctx.fillStyle = '#64748b'; ctx.font = '10.5px sans-serif'; ctx.textAlign = 'left';
  for (let i = 0; i <= 4; i++) {
    const y = pT + (cH / 4) * i;
    ctx.beginPath(); ctx.moveTo(pL, y); ctx.lineTo(w - pR, y); ctx.stroke();
    const v = Math.round(maxV * (1 - i / 4));
    ctx.fillText(`₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`, 2, y + 4);
  }
  ent.forEach(([m, v], i) => {
    const sw = cW / ent.length, x = pL + sw * i + (sw - bW) / 2, bH = (v / maxV) * cH;
    ctx.fillStyle = '#1e3a5f'; ctx.fillRect(x, pT + cH - bH, bW, bH);
    ctx.fillStyle = '#334155'; ctx.textAlign = 'center'; ctx.fillText(m.slice(2), x + bW / 2, h - 8);
  });
}

function populateCustomerDropdown(id) {
  byId('qCustomerId').innerHTML = db.customers.map((c) => `<option value="${c.id}" ${c.id == id ? 'selected' : ''}>${escapeHtml(c.name)}${c.company_name ? ` — ${escapeHtml(c.company_name)}` : ''}</option>`).join('');
}

function renderCustomersTable() {
  const q = (byId('customerSearch').value || '').toLowerCase();
  const rows = db.customers.filter((c) => `${c.name} ${c.company_name} ${c.gstin} ${c.address}`.toLowerCase().includes(q));
  byId('customersTableBody').innerHTML = rows.map((c) => `<tr><td data-label="Name"><strong>${escapeHtml(c.name)}</strong></td><td data-label="Company">${escapeHtml(c.company_name)}</td><td data-label="Address" style="white-space:pre-line;font-size:12.5px;">${escapeHtml(c.address)}</td><td data-label="GSTIN">${escapeHtml(c.gstin)}</td><td data-label="Phone">${escapeHtml(c.phone)}</td><td data-label="Email">${escapeHtml(c.email)}</td><td class="td-actions"><div class="action-btns"><button class="btn btn-outline btn-sm" onclick="editCustomer(${c.id})">Edit</button><button class="btn btn-danger btn-sm" onclick="deleteCustomer(${c.id})">Delete</button></div></td></tr>`).join('') || '<tr><td colspan="7" style="text-align:center;">No customers.</td></tr>';
}

function openCustomerModal(c = null) {
  byId('customerModalTitle').textContent = c ? 'Edit Customer' : 'Add Customer';
  byId('custEditId').value = c ? c.id : ''; byId('custName').value = c ? c.name : ''; byId('custCompany').value = c ? c.company_name : '';
  byId('custAddress').value = c ? c.address : ''; byId('custGstin').value = c ? c.gstin : ''; byId('custPhone').value = c ? c.phone : ''; byId('custEmail').value = c ? c.email : '';
  byId('customerModal').classList.add('open');
}
function closeCustomerModal() { byId('customerModal').classList.remove('open'); }
function editCustomer(id) { const c = db.customers.find((x) => x.id == id); if (c) openCustomerModal(c); }

async function saveCustomer(e) {
  e.preventDefault();
  const eid = byId('custEditId').value;
  const d = { id: eid ? Number(eid) : generateId(), name: byId('custName').value.trim(), company_name: byId('custCompany').value.trim(), address: byId('custAddress').value.trim(), gstin: byId('custGstin').value.trim(), phone: byId('custPhone').value.trim(), email: byId('custEmail').value.trim() };
  if (eid) { const ix = db.customers.findIndex((c) => c.id == eid); if (ix >= 0) db.customers[ix] = d; } else db.customers.unshift(d);
  await saveCustomerToCloud(d);
  closeCustomerModal(); populateCustomerDropdown(d.id); renderCustomersTable(); showToast('Customer saved');
}

async function deleteCustomer(id) {
  if (db.quotations.some((q) => q.customer_id == id)) return alert('Cannot delete a customer with existing quotations.');
  if (!confirm('Delete customer?')) return;
  db.customers = db.customers.filter((c) => c.id != id);
  await deleteCustomerFromCloud(id);
  renderCustomersTable();
}

function populateGeneratorSyncDropdown() {
  byId('genSyncSource').innerHTML = [...db.quotations].sort((a, b) => (a.format === 'fitness_first' ? -1 : 1)).map((q) => {
    const c = db.customers.find((x) => x.id == q.customer_id) || {};
    return `<option value="${q.id}">${escapeHtml(q.quotation_number)} (${escapeHtml(getFormatLabel(normalizeFormat(q.format)))}) — ${escapeHtml(c.name || '')}</option>`;
  }).join('');
}

function syncProductsIntoGenerator() {
  const src = db.quotations.find((q) => q.id == byId('genSyncSource').value);
  if (!src) return alert('Select a source quotation.');
  const pct = parseFloat(byId('genSyncPct').value) || 0, rnd = byId('genSyncRound').checked;
  const adj = (v) => { const x = (Number(v) || 0) * (1 + pct / 100); return rnd ? Math.round(x) : Math.round(x * 100) / 100; };
  byId('qCustomerId').value = src.customer_id; byId('qSubject').value = src.subject || byId('qSubject').value;
  byId('qTaxMode').value = src.tax_mode || 'inclusive'; byId('qSupplyType').value = src.supply_type || 'intra';
  byId('itemsContainer').innerHTML = '';
  (src.items || []).forEach((it) => addItemRow({ ...it, mrp: Number(it.mrp) ? adj(it.mrp) : 0, unit_price: adj(it.unit_price), image_data: '' }));
  recalculateQuotation();
  showToast(`Synced ${(src.items || []).length} items (+${pct}%)`);
}

function openMultiSyncModal(id) {
  const q = db.quotations.find((x) => x.id == id);
  if (!q) return;
  const c = db.customers.find((x) => x.id == q.customer_id) || {};
  byId('msSourceId').value = id;
  byId('msSourceName').textContent = `${q.quotation_number} (${getFormatLabel(normalizeFormat(q.format))}) — ${c.name || ''}`;
  byId('multiSyncModal').classList.add('open');
}
function closeMultiSyncModal() { byId('multiSyncModal').classList.remove('open'); }

async function runMultiSync() {
  const src = db.quotations.find((q) => q.id == byId('msSourceId').value);
  if (!src) return;
  const rnd = byId('msRound').checked, kd = byId('msKeepDesc').checked, targets = [];
  if (byId('msEnable3').checked) targets.push({ fmt: 'lifestyle_commercial', preset: 'lifestyle', pct: parseFloat(byId('msPct3').value) || 0 });
  if (byId('msEnable4').checked) targets.push({ fmt: 'ss_enterprises', preset: 'ss_enterprises', pct: parseFloat(byId('msPct4').value) || 0 });
  if (byId('msEnable2').checked) targets.push({ fmt: 'lifestyle_gst', preset: 'lifestyle', pct: parseFloat(byId('msPct2').value) || 0 });
  if (byId('msEnable5').checked) targets.push({ fmt: 'fitness_first_table', preset: 'fitness_first', pct: parseFloat(byId('msPct5').value) || 0 });
  if (!targets.length) return alert('Select at least 1 format.');
  const labels = [];
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i], p = PRESETS[t.preset], qn = getNextQuotationNumber(), tm = src.tax_mode || 'inclusive', st = src.supply_type || 'intra', f5 = t.fmt === 'fitness_first_table';
    const adj = (v) => { const x = (Number(v) || 0) * (1 + t.pct / 100); return rnd ? Math.round(x) : Math.round(x * 100) / 100; };
    let sub = 0, disc = 0, tb = 0, gtT = 0;
    const items = (src.items || []).map((it, ix) => {
      const q = Number(it.quantity) || 0, dp = Number(it.discount_percent) || 0, gr = Number(it.gst_rate) || 0;
      const up = adj(it.unit_price), mrp = Number(it.mrp) ? adj(it.mrp) : 0, gross = q * up, da = gross * (dp / 100), ad = gross - da;
      const b = tm === 'inclusive' ? ad / (1 + gr / 100) : ad, ga = tm === 'inclusive' ? ad - b : b * (gr / 100), lt = b + ga;
      sub += gross; disc += da; tb += b; gtT += ga;
      return { sl_no: ix + 1, product_name: it.product_name, description: kd ? it.description || '' : '', mrp, quantity: q, unit: it.unit || 'NOS', unit_price: up, discount_percent: dp, gst_rate: gr, basic_amount: b, gst_amount: ga, line_total: lt, image_data: '', photo_size: '' };
    });
    const ex = Number(src.shipping_charges || 0) + Number(src.additional_charges || 0), gt = tb + gtT + ex;
    const nq = {
      id: generateId() + i, format: t.fmt, quotation_number: qn, customer_id: src.customer_id, quotation_date: src.quotation_date, valid_until: src.valid_until || '', reference_no: '',
      subject: src.subject || (f5 ? 'Quotation for Sports Equipment.' : "Quotation for Sports equipment's"), section_heading: src.section_heading || 'GYM EQUIPMENT SECTION',
      status: 'Draft', tax_mode: tm, supply_type: st, photo_size: src.photo_size || db.settings.product_photo_size || 220,
      header_override: { title: p.company_name, certification: p.certification, tagline: p.tagline, gstin: p.gstin, phone: p.phone, email: p.email, addr_web: [p.address, p.website].filter(Boolean).join(' | '), banner_data: '', no_banner: false, footer_data: '', no_footer: false, footer_text: p.page1_footer_text || '' },
      cover_intro: f5 ? 'As per your Requirements for Sports Equipments, We are quoting our best price for the same along with terms & conditions for your kind consideration.\n\nWe have quoted our best prices which are mentioned below.' : p.default_cover,
      why_us: f5 ? '' : p.default_why, terms: f5 ? 'GST Inclusive\nFOR UPTO YOUR Destination' : p.default_terms, notes: 'Thanking you,',
      shipping_charges: Number(src.shipping_charges || 0), additional_charges: Number(src.additional_charges || 0),
      subtotal: sub, total_discount: disc, taxable_amount: tb, cgst_total: st === 'intra' ? gtT / 2 : 0, sgst_total: st === 'intra' ? gtT / 2 : 0, igst_total: st === 'inter' ? gtT : 0, grand_total: gt, amount_in_words: numberToWordsINR(gt), items
    };
    db.quotations.unshift(nq); await saveQuotationToCloud(nq); labels.push(`${qn} (+${t.pct}%)`);
  }
  closeMultiSyncModal(); switchView('quotations'); showToast(`Created: ${labels.join(', ')}`);
}

function switchImportTab(m) {
  byId('cfMode').value = m; byId('tabBtnVisual').classList.toggle('active', m === 'visual'); byId('tabBtnHtml').classList.toggle('active', m === 'html');
  byId('cfVisualPane').style.display = m === 'visual' ? 'block' : 'none'; byId('cfHtmlPane').style.display = m === 'html' ? 'block' : 'none';
}

function insertPlaceholder(ph) {
  const ta = byId('cfHtml'), s = ta.selectionStart || ta.value.length, e = ta.selectionEnd || s;
  ta.value = ta.value.slice(0, s) + ph + ta.value.slice(e); ta.focus();
}

function loadSampleHtmlFormat() {
  byId('cfHtml').value = `<div style="font-family:Arial,sans-serif;font-size:13px;">\n  {{HEADER}}\n  <div style="display:flex;justify-content:space-between;margin:12px 0;"><div><strong>To,</strong><br><strong>{{CUSTOMER_NAME}}</strong><br>{{CUSTOMER_ADDRESS}}</div><div style="text-align:right;"><strong>Date: {{DATE}}</strong></div></div>\n  <div style="text-align:center;font-weight:700;text-decoration:underline;margin:12px 0;">Sub: {{SUBJECT}}</div>\n  <table style="width:100%;border-collapse:collapse;margin:12px 0;" border="1"><thead><tr><th style="padding:6px;">Sl</th><th style="padding:6px;text-align:left;">Product</th><th style="padding:6px;">Qty</th><th style="padding:6px;">Rate</th><th style="padding:6px;">Total</th></tr></thead><tbody>{{#ITEMS}}<tr><td style="padding:6px;text-align:center;">{{SL}}</td><td style="padding:6px;"><strong>{{NAME}}</strong><br><small>{{SPECS}}</small></td><td style="padding:6px;text-align:center;">{{QTY}} {{UNIT}}</td><td style="padding:6px;text-align:right;">{{RATE}}</td><td style="padding:6px;text-align:right;">{{TOTAL}}</td></tr>{{/ITEMS}}</tbody></table>\n  <div style="text-align:right;font-weight:700;">TOTAL: {{GRAND_TOTAL}}</div>\n  <div style="font-weight:700;margin:8px 0 18px;">IN WORDS: {{AMOUNT_WORDS}}</div>\n  <div style="display:flex;justify-content:space-between;align-items:flex-end;"><div><strong>Terms &amp; Conditions:</strong>{{TERMS_LIST}}</div><div style="text-align:center;">{{STAMP}}<div><strong>{{SIGNATORY}}</strong></div></div></div>\n  {{FOOTER}}\n</div>`;
}

function openFormatImporter(editId = null) {
  const ex = editId ? getCustomFormats().find((f) => f.id === editId) : null;
  byId('cfEditId').value = ex ? ex.id : ''; byId('cfName').value = ex ? ex.name : '';
  if (byId('cfImportStatus')) byId('cfImportStatus').textContent = '';
  if (ex && ex.mode === 'html') { switchImportTab('html'); byId('cfHtml').value = ex.html || ''; }
  else {
    switchImportTab('visual');
    const v = ex?.visual || { pages: '1', hdr: 'letterhead', border: 'full', font: 'Arial,sans-serif', color: '#1e3a5f', showTo: '1', cols: ['sl', 'name', 'specs', 'qty', 'rate', 'gst', 'total'] };
    byId('cfPages').value = v.pages || '1'; byId('cfHdrStyle').value = v.hdr || 'letterhead'; byId('cfBorder').value = v.border || 'full';
    byId('cfFont').value = v.font || 'Arial,sans-serif'; byId('cfColor').value = v.color || '#1e3a5f'; byId('cfShowTo').value = v.showTo ?? '1';
    document.querySelectorAll('.cf-col').forEach((cb) => { cb.checked = (v.cols || []).includes(cb.value); });
  }
  byId('formatImportModal').classList.add('open');
}
function closeFormatImporter() { byId('formatImportModal').classList.remove('open'); }

async function readZipEntryText(buf, target) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Invalid .docx ZIP archive');
  let pos = dv.getUint32(eocd + 16, true), cnt = dv.getUint16(eocd + 10, true);
  for (let i = 0; i < cnt; i++) {
    if (dv.getUint32(pos, true) !== 0x02014b50) break;
    const m = dv.getUint16(pos + 10, true), csz = dv.getUint32(pos + 20, true), nl = dv.getUint16(pos + 28, true), el = dv.getUint16(pos + 30, true), cl = dv.getUint16(pos + 32, true), lo = dv.getUint32(pos + 42, true);
    const name = new TextDecoder().decode(u8.subarray(pos + 46, pos + 46 + nl));
    pos += 46 + nl + el + cl;
    if (name === target) {
      const lnl = dv.getUint16(lo + 26, true), lel = dv.getUint16(lo + 28, true), raw = u8.subarray(lo + 30 + lnl + lel, lo + 30 + lnl + lel + csz);
      if (m === 0) return new TextDecoder().decode(raw);
      if (m === 8) return new TextDecoder().decode(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      throw new Error('Unsupported ZIP compression');
    }
  }
  return '';
}

function loadPdfJsLibrary() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; res(window.pdfjsLib); };
    s.onerror = () => rej(new Error('Could not load PDF.js'));
    document.head.appendChild(s);
  });
}

function detectColumnsFromHeaderCells(cells) {
  const cols = [], joined = cells.join(' ').toLowerCase();
  const map = [[/(sl|sr|ser)/, 'sl'], [/(product|particular|item|description)/, 'name'], [/(qty|qnty|quantity)/, 'qty'], [/mrp/, 'mrp'], [/(rate|price|ret\s*per)/, 'rate'], [/basic/, 'basic'], [/(gst|tax)/, 'gst'], [/(total|amount)/, 'total']];
  cells.forEach((c) => { const lc = c.toLowerCase(); for (const [rx, k] of map) if (rx.test(lc) && !cols.includes(k)) { cols.push(k); break; } });
  if (!cols.length) {
    if (/sl|ser/.test(joined)) cols.push('sl');
    cols.push('name');
    if (/qty|qnty/.test(joined)) cols.push('qty'); if (/mrp/.test(joined)) cols.push('mrp');
    if (/rate|price|ret/.test(joined)) cols.push('rate'); if (/basic/.test(joined)) cols.push('basic');
    if (/gst|tax/.test(joined)) cols.push('gst'); if (/total|amount/.test(joined)) cols.push('total');
  }
  if (cols.includes('name') && !cols.includes('specs')) cols.push('specs');
  return cols.length >= 2 ? cols : ['sl', 'name', 'specs', 'qty', 'rate', 'gst', 'total'];
}

function buildTemplateHtmlFromMeta(meta) {
  const { pages, border, font, color, showTo, cols } = meta, lbl = { sl: 'SL No', name: 'Product Name', specs: 'Specs', qty: 'QTY', mrp: 'MRP', rate: 'Rate', basic: 'Basic', gst: 'GST', total: 'Total' };
  const ac = cols.filter((k) => k !== 'specs' || !cols.includes('name')), bCss = border === 'full' ? 'border:1px solid #222;' : border === 'comm' ? 'border-top:1px solid #222;border-bottom:1px solid #222;' : 'border-bottom:1px solid #cbd5e1;';
  const ths = ac.map((k) => `<th style="${bCss}padding:6px;color:${color};text-align:${k === 'name' ? 'left' : 'center'};">${lbl[k] || k}</th>`).join('');
  const tds = ac.map((k) => k === 'sl' ? `<td style="${bCss}padding:6px;text-align:center;">{{SL}}</td>` : k === 'name' ? `<td style="${bCss}padding:6px;"><strong>{{NAME}}</strong>${cols.includes('specs') ? '<br><small>{{SPECS}}</small>' : ''}</td>` : k === 'qty' ? `<td style="${bCss}padding:6px;text-align:center;">{{QTY}} {{UNIT}}</td>` : k === 'mrp' ? `<td style="${bCss}padding:6px;text-align:right;">{{MRP}}</td>` : k === 'rate' ? `<td style="${bCss}padding:6px;text-align:right;">{{RATE}}</td>` : k === 'basic' ? `<td style="${bCss}padding:6px;text-align:right;">{{BASIC}}</td>` : k === 'gst' ? `<td style="${bCss}padding:6px;text-align:center;">{{GST_AMT}} ({{GST_PCT}})</td>` : `<td style="${bCss}padding:6px;text-align:right;font-weight:700;">{{TOTAL}}</td>`).join('');
  const toB = showTo === '1' ? '<div style="display:flex;justify-content:space-between;margin:12px 0;"><div><strong>To,</strong><br><strong>{{CUSTOMER_NAME}}</strong><br>{{CUSTOMER_ADDRESS}}</div><div style="text-align:right;"><strong>Date: {{DATE}}</strong></div></div>' : '<div style="text-align:right;font-weight:700;margin:10px 0;">DATE: {{DATE}}</div>';
  return `<div style="font-family:${font};font-size:13px;">{{HEADER}}${toB}<div style="text-align:center;font-weight:700;text-decoration:underline;margin:10px 0;">Sub: {{SUBJECT}}</div><p>{{COVER_INTRO}}</p>${pages === '2' ? '<div style="page-break-after:always;"></div>' : ''}<table style="width:100%;border-collapse:collapse;margin:12px 0;${border === 'comm' ? 'border:1px solid #222;' : ''}"><thead><tr>${ths}</tr></thead><tbody>{{#ITEMS}}<tr>${tds}</tr>{{/ITEMS}}</tbody></table><div style="text-align:right;font-weight:700;color:${color};">TOTAL: {{GRAND_TOTAL}}</div><div style="font-weight:700;margin:8px 0 16px;color:${color};">IN WORDS: {{AMOUNT_WORDS}}</div><div style="display:flex;justify-content:space-between;align-items:flex-end;"><div><strong>Terms &amp; Conditions:</strong>{{TERMS_LIST}}</div><div style="text-align:center;">{{STAMP}}<div><strong>{{SIGNATORY}}</strong></div></div></div>{{FOOTER}}</div>`;
}

function applyImportedMetaToBuilder(meta) {
  if (meta.name && !byId('cfName').value.trim()) byId('cfName').value = meta.name;
  byId('cfPages').value = meta.pages || '1'; byId('cfHdrStyle').value = meta.hdr || 'letterhead'; byId('cfBorder').value = meta.border || 'full';
  byId('cfFont').value = meta.font || 'Arial,sans-serif'; byId('cfColor').value = meta.color || '#1e3a5f'; byId('cfShowTo').value = meta.showTo ?? '1';
  document.querySelectorAll('.cf-col').forEach((cb) => { cb.checked = meta.cols.includes(cb.value); });
  byId('cfHtml').value = meta.htmlTpl; switchImportTab('visual');
}

async function importFormatFile(inp) {
  const f = inp.files[0]; if (!f) return;
  const st = byId('cfImportStatus'), ext = (f.name.split('.').pop() || '').toLowerCase(), base = f.name.replace(/\.[^.]+$/, '');
  if (st) st.textContent = `Reading ${f.name}...`;
  try {
    if (ext === 'json') {
      const obj = JSON.parse(await f.text()), arr = Array.isArray(obj) ? obj : [obj], cur = getCustomFormats();
      arr.forEach((it) => { if (it && it.name) cur.push({ ...it, id: `custom_${generateId()}${Math.floor(Math.random() * 99)}` }); });
      db.settings.custom_formats = cur; await saveSettingsToCloud(db.settings); refreshFormatSelects(); closeFormatImporter(); showToast('JSON format imported!');
    } else if (ext === 'html' || ext === 'htm' || ext === 'txt') {
      switchImportTab('html'); byId('cfName').value = byId('cfName').value || base; byId('cfHtml').value = await f.text();
      if (st) st.textContent = 'HTML loaded! Click Save Format.'; showToast('HTML loaded');
    } else if (ext === 'docx') {
      const xmlStr = await readZipEntryText(await f.arrayBuffer(), 'word/document.xml'); if (!xmlStr) throw new Error('word/document.xml missing');
      const xml = new DOMParser().parseFromString(xmlStr, 'application/xml'), allT = xml.documentElement.textContent || '', hasBr = Boolean(xml.querySelector('br[type="page"],[*|type="page"]')), tbls = [...xml.getElementsByTagNameNS('*', 'tbl')];
      let hc = [], border = 'full';
      for (const t of tbls) {
        const tr0 = t.getElementsByTagNameNS('*', 'tr')[0]; if (!tr0) continue;
        const cs = [...tr0.getElementsByTagNameNS('*', 'tc')].map((tc) => (tc.textContent || '').trim()).filter(Boolean);
        if (cs.length >= 3 && /sl|ser|product|particular|qty|rate|price|total|amount/i.test(cs.join(' '))) {
          hc = cs; const iv = t.getElementsByTagNameNS('*', 'insideV')[0]; if (iv && iv.getAttribute('w:val') === 'none') border = 'comm'; break;
        }
      }
      const cols = detectColumnsFromHeaderCells(hc), hdr = /lifestyle|importer/i.test(allT) ? 'lifestyle' : /enterprises|ret\s*per/i.test(allT) ? 'ss' : 'letterhead', font = /arial|calibri/i.test(xmlStr) ? 'Arial,sans-serif' : "'Times New Roman',Georgia,serif", color = /163A84/i.test(xmlStr) ? '#163a84' : /CC0000|DC0000/i.test(xmlStr) ? '#cc0000' : '#1e3a5f', showTo = /\bTo,/i.test(allT) ? '1' : '0', pages = hasBr ? '2' : '1';
      const meta = { name: base, pages, hdr, border, font, color, showTo, cols }; meta.htmlTpl = buildTemplateHtmlFromMeta(meta);
      applyImportedMetaToBuilder(meta); if (st) st.textContent = `Word parsed: ${pages}-Page, ${cols.length} cols. Click Save!`; showToast('Word format imported!');
    } else if (ext === 'pdf') {
      const pdfjs = await loadPdfJsLibrary(), pdf = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
      let ft = '', hc = [];
      for (let p = 1; p <= Math.min(pdf.numPages, 4); p++) {
        const tc = await (await pdf.getPage(p)).getTextContent(), rows = [];
        tc.items.forEach((it) => { const y = Math.round(it.transform[5] / 5) * 5, x = it.transform[4], str = (it.str || '').trim(); if (!str) return; let r = rows.find((z) => Math.abs(z.y - y) <= 4); if (!r) { r = { y, items: [] }; rows.push(r); } r.items.push({ x, str }); });
        rows.sort((a, b) => b.y - a.y).forEach((r) => { r.items.sort((a, b) => a.x - b.x); const ln = r.items.map((i) => i.str).join(' '); ft += `${ln}\n`; if (!hc.length && r.items.length >= 3 && /sl|ser|product|particular|qty|qnty|rate|price|total|amount/i.test(ln)) hc = r.items.map((i) => i.str); });
      }
      const cols = detectColumnsFromHeaderCells(hc), hdr = /lifestyle|importer/i.test(ft) ? 'lifestyle' : /enterprises|ret\s*per/i.test(ft) ? 'ss' : 'letterhead', showTo = /\bTo,/i.test(ft) ? '1' : '0', pages = pdf.numPages > 1 ? '2' : '1', color = hdr === 'lifestyle' ? '#163a84' : hdr === 'ss' ? '#cc0000' : '#1e3a5f';
      const meta = { name: base, pages, hdr, border: 'full', font: 'Arial,sans-serif', color, showTo, cols }; meta.htmlTpl = buildTemplateHtmlFromMeta(meta);
      applyImportedMetaToBuilder(meta); if (st) st.textContent = `PDF (${pdf.numPages} pg) parsed: ${cols.length} cols. Click Save!`; showToast('PDF format imported!');
    } else alert('Supported formats: .pdf, .docx, .html, .json');
  } catch (err) { if (st) st.textContent = `Error: ${err.message || err}`; alert(`Import error: ${err.message || err}`); }
  inp.value = '';
}

async function saveCustomFormat(e) {
  e.preventDefault();
  const id = byId('cfEditId').value || `custom_${generateId()}`, mode = byId('cfMode').value, name = byId('cfName').value.trim(), cols = [...document.querySelectorAll('.cf-col:checked')].map((cb) => cb.value);
  if (mode === 'visual' && !cols.length) return alert('Select at least 1 column.');
  if (mode === 'html' && !byId('cfHtml').value.trim()) return alert('Paste an HTML template first.');
  const obj = mode === 'html' ? { id, name, mode: 'html', html: byId('cfHtml').value } : { id, name, mode: 'visual', visual: { pages: byId('cfPages').value, hdr: byId('cfHdrStyle').value, border: byId('cfBorder').value, font: byId('cfFont').value, color: byId('cfColor').value, showTo: byId('cfShowTo').value, cols } };
  const list = getCustomFormats(), ix = list.findIndex((f) => f.id === id);
  if (ix >= 0) list[ix] = obj; else list.push(obj);
  db.settings.custom_formats = list; await saveSettingsToCloud(db.settings); refreshFormatSelects(); closeFormatImporter();
  if (byId('view-generator').classList.contains('active')) byId('qFormat').value = id;
  if (byId('view-preview').classList.contains('active')) changePreviewFormat(id);
  showToast(`Format "${name}" saved!`);
}

function renderCustomFormatsList() {
  const el = byId('customFormatsList'); if (!el) return;
  const list = getCustomFormats();
  el.innerHTML = list.length ? list.map((f) => `<div class="fmt-row"><div><strong>${escapeHtml(f.name)}</strong> <span class="badge badge-Sent">${f.mode === 'html' ? 'HTML' : `Visual (${(f.visual?.cols || []).length} Cols)`}</span></div><div class="action-btns"><button type="button" class="btn btn-outline btn-sm" onclick="openFormatImporter('${escapeHtml(f.id)}')">Edit</button><button type="button" class="btn btn-outline btn-sm" onclick="exportCustomFormat('${escapeHtml(f.id)}')">Export JSON</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteCustomFormat('${escapeHtml(f.id)}')">Delete</button></div></div>`).join('') : '<div style="font-size:12.5px; color:var(--muted);">No custom formats yet. Click "+ Import" to import PDF, Word, HTML, or JSON.</div>';
}

function exportCustomFormat(id) {
  const f = getCustomFormats().find((x) => x.id === id); if (!f) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(f, null, 2)], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = `${f.name.replace(/[^a-z0-9]/gi, '_')}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function deleteCustomFormat(id) {
  if (!confirm('Delete custom format?')) return;
  db.settings.custom_formats = getCustomFormats().filter((f) => f.id !== id);
  await saveSettingsToCloud(db.settings); refreshFormatSelects(); showToast('Removed');
}

function applyCompanyPresetToGenerator(k) {
  const p = PRESETS[k]; if (!p) return;
  byId('qHdrTitle').value = p.company_name; byId('qHdrCert').value = p.certification; byId('qHdrTagline').value = p.tagline;
  byId('qHdrGstin').value = p.gstin; byId('qHdrPhone').value = p.phone; byId('qHdrEmail').value = p.email;
  byId('qHdrAddrWeb').value = [p.address, p.website].filter(Boolean).join(' | '); byId('qFtrText').value = p.page1_footer_text || '';
  byId('qCoverIntro').value = p.default_cover; byId('qWhyUs').value = p.default_why; byId('qTerms').value = p.default_terms;
  showToast(`${p.company_name} loaded`);
}

function onGeneratorFormatChange() {
  const fmt = byId('qFormat').value;
  if (fmt === 'lifestyle_gst') { byId('qTaxMode').value = 'exclusive'; recalculateQuotation(); }
  else if (fmt === 'fitness_first_table') { byId('qTaxMode').value = 'inclusive'; recalculateQuotation(); }
  byId('genSyncPct').value = fmt === 'lifestyle_commercial' ? 10 : fmt === 'ss_enterprises' ? 13 : 0;
  if (!byId('qEditId').value) {
    if (fmt === 'ss_enterprises') applyCompanyPresetToGenerator('ss_enterprises');
    if (fmt === 'lifestyle_gst' || fmt === 'lifestyle_commercial') applyCompanyPresetToGenerator('lifestyle');
    if (fmt === 'fitness_first') applyCompanyPresetToGenerator('fitness_first');
    if (fmt === 'fitness_first_table') {
      applyCompanyPresetToGenerator('fitness_first');
      byId('qSubject').value = 'Quotation for Sports Equipment.';
      byId('qCoverIntro').value = 'As per your Requirements for Sports Equipments, We are quoting our best price for the same along with terms & conditions for your kind consideration.\n\nWe have quoted our best prices which are mentioned below.';
      byId('qTerms').value = 'GST Inclusive\nFOR UPTO YOUR Destination';
    }
  }
}

function applyPresetToSettings(k) {
  const p = PRESETS[k]; if (!p) return;
  byId('setCompanyName').value = p.company_name; byId('setCertification').value = p.certification; byId('setTagline').value = p.tagline;
  byId('setGstin').value = p.gstin; byId('setPhone').value = p.phone; byId('setEmail').value = p.email;
  byId('setAddress').value = p.address; byId('setWebsite').value = p.website;
  byId('setHeaderTitleColor').value = p.header_title_color; byId('setHeaderInfoColor').value = p.header_info_color;
  byId('setHeaderTitleSize').value = p.header_title_size; byId('setSignatoryLabel').value = p.signatory_label;
  byId('setPage1FooterText').value = p.page1_footer_text || ''; byId('setDefaultCover').value = p.default_cover;
  byId('setDefaultWhy').value = p.default_why; byId('setDefaultTerms').value = p.default_terms;
  updateSettingsHeaderPreview(); showToast(`${p.company_name} loaded`);
}

function getNextQuotationNumber() {
  const y = new Date().getFullYear(), p = `QT-${y}-`;
  const nums = db.quotations.map((q) => q.quotation_number).filter((n) => typeof n === 'string' && n.startsWith(p)).map((n) => parseInt(n.split('-')[2], 10) || 0);
  return `${p}${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0')}`;
}

function loadDefaultHeaderIntoQuotation() {
  const s = db.settings;
  byId('qHdrTitle').value = s.company_name || ''; byId('qHdrCert').value = s.certification || ''; byId('qHdrTagline').value = s.tagline || '';
  byId('qHdrGstin').value = s.gstin || ''; byId('qHdrPhone').value = s.phone || ''; byId('qHdrEmail').value = s.email || '';
  byId('qHdrAddrWeb').value = [s.address, s.website].filter(Boolean).join(' | ');
  const b = s.banner_data || ''; byId('qHdrImgData').value = b; byId('qHdrNoBanner').value = '0'; byId('qHdrPreview').src = b; byId('qHdrPreview').style.display = b ? 'block' : 'none';
  const fi = s.page1_footer_data || ''; byId('qFtrImgData').value = fi; byId('qFtrNoFooter').value = '0'; byId('qFtrText').value = s.page1_footer_text || ''; byId('qFtrPreview').src = fi; byId('qFtrPreview').style.display = fi ? 'block' : 'none';
}

function openNewQuotation() {
  switchView('generator'); refreshFormatSelects();
  byId('generatorFormTitle').textContent = 'Create Quotation'; byId('qEditId').value = '';
  const df = normalizeFormat(db.settings.default_format), f5 = df === 'fitness_first_table';
  byId('qFormat').value = df; byId('qPresetSelect').value = ''; byId('qNumber').value = getNextQuotationNumber();
  byId('qDate').value = new Date().toISOString().slice(0, 10); byId('qValidUntil').value = ''; byId('qReference').value = ''; byId('qStatus').value = 'Draft';
  byId('qSubject').value = f5 ? 'Quotation for Sports Equipment.' : "Quotation for Sports equipment's"; byId('qSectionHeading').value = 'GYM EQUIPMENT SECTION';
  byId('qTaxMode').value = df === 'lifestyle_gst' ? 'exclusive' : 'inclusive'; byId('qSupplyType').value = 'intra';
  byId('qPhotoSize').value = String(db.settings.product_photo_size || 220);
  byId('genSyncPct').value = df === 'lifestyle_commercial' ? 10 : df === 'ss_enterprises' ? 13 : 0;
  loadDefaultHeaderIntoQuotation();
  byId('qCoverIntro').value = f5 ? 'As per your Requirements for Sports Equipments, We are quoting our best price for the same along with terms & conditions for your kind consideration.\n\nWe have quoted our best prices which are mentioned below.' : db.settings.default_cover;
  byId('qWhyUs').value = db.settings.default_why; byId('qTerms').value = f5 ? 'GST Inclusive\nFOR UPTO YOUR Destination' : db.settings.default_terms;
  byId('qNotes').value = 'Thanking you,'; byId('qShipping').value = 0; byId('qAdditional').value = 0;
  populateCustomerDropdown(db.customers[0]?.id); populateGeneratorSyncDropdown();
  byId('itemsContainer').innerHTML = ''; addItemRow(); recalculateQuotation();
}

function editQuotation(id) {
  const q = db.quotations.find((x) => x.id == id); if (!q) return;
  switchView('generator'); refreshFormatSelects();
  byId('generatorFormTitle').textContent = `Edit ${q.quotation_number}`; byId('qEditId').value = q.id;
  byId('qFormat').value = normalizeFormat(q.format); byId('qNumber').value = q.quotation_number; byId('qDate').value = q.quotation_date;
  byId('qValidUntil').value = q.valid_until || ''; byId('qReference').value = q.reference_no || ''; byId('qStatus').value = q.status;
  byId('qSubject').value = q.subject || ''; byId('qSectionHeading').value = q.section_heading || 'GYM EQUIPMENT SECTION';
  byId('qTaxMode').value = q.tax_mode || 'exclusive'; byId('qSupplyType').value = q.supply_type || 'intra';
  byId('qPhotoSize').value = String(q.photo_size || db.settings.product_photo_size || 220);
  const h = q.header_override || {}, s = db.settings;
  byId('qHdrTitle').value = h.title ?? s.company_name; byId('qHdrCert').value = h.certification ?? s.certification; byId('qHdrTagline').value = h.tagline ?? s.tagline;
  byId('qHdrGstin').value = h.gstin ?? s.gstin; byId('qHdrPhone').value = h.phone ?? s.phone; byId('qHdrEmail').value = h.email ?? s.email;
  byId('qHdrAddrWeb').value = h.addr_web ?? [s.address, s.website].filter(Boolean).join(' | ');
  const b = h.no_banner ? '' : (h.banner_data !== undefined && h.banner_data !== '' ? h.banner_data : s.banner_data || '');
  byId('qHdrImgData').value = b; byId('qHdrNoBanner').value = h.no_banner ? '1' : '0'; byId('qHdrPreview').src = b; byId('qHdrPreview').style.display = b ? 'block' : 'none';
  const fi = h.no_footer ? '' : (h.footer_data !== undefined && h.footer_data !== '' ? h.footer_data : s.page1_footer_data || '');
  byId('qFtrImgData').value = fi; byId('qFtrNoFooter').value = h.no_footer ? '1' : '0';
  byId('qFtrText').value = h.footer_text !== undefined && h.footer_text !== '' ? h.footer_text : s.page1_footer_text || '';
  byId('qFtrPreview').src = fi; byId('qFtrPreview').style.display = fi ? 'block' : 'none';
  byId('qCoverIntro').value = q.cover_intro || ''; byId('qWhyUs').value = q.why_us || ''; byId('qTerms').value = q.terms || '';
  byId('qNotes').value = q.notes || ''; byId('qShipping').value = q.shipping_charges || 0; byId('qAdditional').value = q.additional_charges || 0;
  populateCustomerDropdown(q.customer_id); populateGeneratorSyncDropdown();
  byId('itemsContainer').innerHTML = ''; (q.items || []).forEach((it) => addItemRow(it)); recalculateQuotation();
}

function addItemRow(item = null) {
  const container = byId('itemsContainer'), index = container.children.length + 1;
  const photoSize = item && item.photo_size ? String(item.photo_size) : '';
  const existingUrl = item && item.image_data && item.image_data.startsWith('http') ? item.image_data : '';
  const card = document.createElement('div');
  card.className = 'item-card';
  card.innerHTML = `
    <div class="item-top">
      <strong>Item #<span class="item-sl">${index}</span></strong>
      <span class="pill-calc">Basic: ₹0.00 + GST: ₹0.00 = Total: ₹0.00</span>
      <button type="button" class="btn btn-danger btn-sm" onclick="removeItemRow(this)">Remove</button>
    </div>
    <div class="grid-3">
      <div class="field span-2"><label>Product Name *</label><input type="text" class="it-name" required value="${escapeHtml(item ? item.product_name : '')}" /></div>
      <div class="field"><label>MRP (₹)</label><input type="number" class="it-mrp" min="0" step="0.01" value="${item && item.mrp !== undefined ? item.mrp : 0}" /></div>
      <div class="field span-2"><label>Specs / Description</label><textarea class="it-desc" rows="3" placeholder="One spec per line...">${escapeHtml(item ? item.description : '')}</textarea></div>
      <div class="field">
        <label>Photo (Upload or Link) &amp; Size</label>
        <input type="file" accept="image/*" onchange="loadItemImage(this)" />
        <div class="inline-row" style="margin-top:5px;">
          <input type="text" class="it-img-url" placeholder="Paste image link (https://...)" value="${escapeHtml(existingUrl)}" onkeydown="if(event.key==='Enter'){event.preventDefault(); fetchItemImageFromUrl(this);}" />
          <button type="button" class="btn btn-outline btn-sm it-fetch-btn" onclick="fetchItemImageFromUrl(this)">Fetch</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="clearItemImage(this)" title="Remove Photo">✕</button>
        </div>
        <input type="hidden" class="it-img-data" value="${item && item.image_data ? escapeHtml(item.image_data) : ''}" />
        <div class="inline-row" style="margin-top:5px;">
          <img class="item-thumb" src="${item && item.image_data ? escapeHtml(item.image_data) : ''}" style="display:${item && item.image_data ? 'block' : 'none'};" />
          <select class="it-photo-size" style="font-size:12px; padding:5px;">
            <option value="" ${photoSize === '' ? 'selected' : ''}>Default</option>
            <option value="180" ${photoSize === '180' ? 'selected' : ''}>Small</option>
            <option value="220" ${photoSize === '220' ? 'selected' : ''}>Normal</option>
            <option value="280" ${photoSize === '280' ? 'selected' : ''}>Large</option>
            <option value="340" ${photoSize === '340' ? 'selected' : ''}>XL</option>
            <option value="410" ${photoSize === '410' ? 'selected' : ''}>XXL</option>
            <option value="480" ${photoSize === '480' ? 'selected' : ''}>Full</option>
          </select>
        </div>
      </div>
      <div class="field"><label>Qty</label><input type="number" class="it-qty" min="0.01" step="0.01" value="${item ? item.quantity : 1}" oninput="recalculateQuotation()" /></div>
      <div class="field"><label>Unit</label><input type="text" class="it-unit" value="${escapeHtml(item ? item.unit : 'NOS')}" /></div>
      <div class="field"><label>Offer Rate (₹)</label><input type="number" class="it-price" min="0" step="0.01" value="${item ? item.unit_price : 0}" oninput="recalculateQuotation()" /></div>
      <div class="field"><label>Discount (%)</label><input type="number" class="it-disc" min="0" max="100" step="0.01" value="${item ? item.discount_percent : 0}" oninput="recalculateQuotation()" /></div>
      <div class="field"><label>GST %</label><select class="it-gst" onchange="recalculateQuotation()">${[0, 5, 12, 18, 28].map((r) => `<option value="${r}" ${(item ? item.gst_rate : 18) == r ? 'selected' : ''}>${r}%</option>`).join('')}</select></div>
      <div class="field"><label>Line Total (₹)</label><input type="text" class="it-line-total" readonly style="font-weight:700; background:#eff6ff;" value="0.00" /></div>
    </div>
  `;
  container.appendChild(card);
  renumberItems();
}

function removeItemRow(btn) {
  if (byId('itemsContainer').children.length <= 1) return alert('At least 1 item is required.');
  btn.closest('.item-card').remove(); renumberItems(); recalculateQuotation();
}
function renumberItems() { document.querySelectorAll('#itemsContainer .item-sl').forEach((el, i) => { el.textContent = i + 1; }); }

async function loadItemImage(input) {
  const f = input.files[0]; if (!f) return;
  try {
    const d = await compressImageFile(f, 680), card = input.closest('.item-card');
    card.querySelector('.it-img-data').value = d;
    const urlIn = card.querySelector('.it-img-url'); if (urlIn) urlIn.value = '';
    const thumb = card.querySelector('.item-thumb'); thumb.src = d; thumb.style.display = 'block';
  } catch { showToast('Could not process product photo'); }
}

function clearItemImage(el) {
  const card = el.closest('.item-card');
  card.querySelector('.it-img-data').value = '';
  const urlIn = card.querySelector('.it-img-url'); if (urlIn) urlIn.value = '';
  const fileIn = card.querySelector('input[type="file"]'); if (fileIn) fileIn.value = '';
  const thumb = card.querySelector('.item-thumb'); thumb.src = ''; thumb.style.display = 'none';
  showToast('Photo removed');
}

function fetchImageAsCompressedDataUrl(url, maxDim = 680) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const s = Math.min(maxDim / (img.width || maxDim), maxDim / (img.height || maxDim), 1);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
        const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      } catch (e) { reject(e); }
    };
    img.onerror = () => reject(new Error('CORS or load error'));
    img.src = url;
  });
}

function checkDirectImageUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = () => reject(new Error('Invalid image URL'));
    img.src = url;
  });
}

async function fetchItemImageFromUrl(el) {
  const card = el.closest('.item-card'), urlIn = card.querySelector('.it-img-url'), btn = card.querySelector('.it-fetch-btn');
  const url = (urlIn.value || '').trim();
  if (!url) return showToast('Paste an image link first');
  if (!/^https?:\/\/|^data:image\//i.test(url)) return showToast('Enter a valid http:// or https:// image link');
  const orig = btn.textContent; btn.disabled = true; btn.textContent = '...';
  try {
    let finalSrc = '';
    if (url.startsWith('data:image/')) finalSrc = url;
    else {
      try { finalSrc = await fetchImageAsCompressedDataUrl(url, 680); }
      catch { finalSrc = await checkDirectImageUrl(url); }
    }
    card.querySelector('.it-img-data').value = finalSrc;
    const thumb = card.querySelector('.item-thumb'); thumb.src = finalSrc; thumb.style.display = 'block';
    showToast(finalSrc.startsWith('data:') ? 'Photo fetched & saved!' : 'Photo link attached (Preview/Print ready)');
  } catch { showToast('Could not fetch photo. Check that the link opens an image directly.'); }
  finally { btn.disabled = false; btn.textContent = orig; }
}

function recalculateQuotation() {
  const tm = byId('qTaxMode').value, st = byId('qSupplyType').value, shp = parseFloat(byId('qShipping').value) || 0, add = parseFloat(byId('qAdditional').value) || 0;
  let sub = 0, disc = 0, tb = 0, gst = 0;
  document.querySelectorAll('#itemsContainer .item-card').forEach((card) => {
    const q = parseFloat(card.querySelector('.it-qty').value) || 0, p = parseFloat(card.querySelector('.it-price').value) || 0;
    const d = parseFloat(card.querySelector('.it-disc').value) || 0, g = parseFloat(card.querySelector('.it-gst').value) || 0;
    const gr = q * p, da = gr * (d / 100), ad = gr - da, tx = tm === 'inclusive' ? ad / (1 + g / 100) : ad, ga = tm === 'inclusive' ? ad - tx : tx * (g / 100), lt = tx + ga;
    sub += gr; disc += da; tb += tx; gst += ga;
    card.querySelector('.it-line-total').value = formatMoney(lt);
    card.querySelector('.pill-calc').textContent = `Basic: ₹${formatMoney(tx)} + GST (${g}%): ₹${formatMoney(ga)} = ₹${formatMoney(lt)}`;
  });
  const cg = st === 'intra' ? gst / 2 : 0, sg = st === 'intra' ? gst / 2 : 0, ig = st === 'inter' ? gst : 0, ex = shp + add, gt = tb + gst + ex, w = numberToWordsINR(gt);
  byId('calcTaxable').textContent = `₹${formatMoney(tb)}`; byId('calcDiscount').textContent = `-₹${formatMoney(disc)}`;
  byId('calcCGST').textContent = `₹${formatMoney(cg)}`; byId('calcSGST').textContent = `₹${formatMoney(sg)}`; byId('calcIGST').textContent = `₹${formatMoney(ig)}`;
  byId('calcTotalGst').textContent = `₹${formatMoney(gst)}`;
  byId('rowCGST').style.display = st === 'intra' ? 'flex' : 'none'; byId('rowSGST').style.display = st === 'intra' ? 'flex' : 'none'; byId('rowIGST').style.display = st === 'inter' ? 'flex' : 'none';
  byId('calcExtras').textContent = `₹${formatMoney(ex)}`; byId('calcGrandTotal').textContent = `₹${formatMoney(gt)}`; byId('calcWords').textContent = w;
  return { subtotal: sub, totalDiscount: disc, taxableTotal: tb, cgst: cg, sgst: sg, igst: ig, totalGst: gst, grandTotal: gt, words: w };
}

function saveAsDraft() { byId('qStatus').value = 'Draft'; byId('quotationForm').requestSubmit(); }

async function saveQuotation(e) {
  e.preventDefault();
  const eid = byId('qEditId').value, tot = recalculateQuotation(), tm = byId('qTaxMode').value, items = [];
  document.querySelectorAll('#itemsContainer .item-card').forEach((card, ix) => {
    const q = parseFloat(card.querySelector('.it-qty').value) || 0, p = parseFloat(card.querySelector('.it-price').value) || 0, d = parseFloat(card.querySelector('.it-disc').value) || 0, g = parseFloat(card.querySelector('.it-gst').value) || 0;
    const ad = q * p * (1 - d / 100), b = tm === 'inclusive' ? ad / (1 + g / 100) : ad, ga = tm === 'inclusive' ? ad - b : b * (g / 100);
    items.push({ sl_no: ix + 1, product_name: card.querySelector('.it-name').value.trim(), description: card.querySelector('.it-desc').value.trim(), mrp: parseFloat(card.querySelector('.it-mrp').value) || 0, quantity: q, unit: card.querySelector('.it-unit').value.trim() || 'NOS', unit_price: p, discount_percent: d, gst_rate: g, basic_amount: b, gst_amount: ga, line_total: b + ga, image_data: card.querySelector('.it-img-data').value, photo_size: card.querySelector('.it-photo-size').value });
  });
  const id = eid ? Number(eid) : generateId();
  const doc = {
    id, format: byId('qFormat').value, quotation_number: byId('qNumber').value.trim(), customer_id: Number(byId('qCustomerId').value),
    quotation_date: byId('qDate').value, valid_until: byId('qValidUntil').value, reference_no: byId('qReference').value.trim(),
    subject: byId('qSubject').value.trim(), section_heading: byId('qSectionHeading').value.trim(), status: byId('qStatus').value,
    tax_mode: tm, supply_type: byId('qSupplyType').value, photo_size: Number(byId('qPhotoSize').value) || 220,
    header_override: { title: byId('qHdrTitle').value.trim(), certification: byId('qHdrCert').value.trim(), tagline: byId('qHdrTagline').value.trim(), gstin: byId('qHdrGstin').value.trim(), phone: byId('qHdrPhone').value.trim(), email: byId('qHdrEmail').value.trim(), addr_web: byId('qHdrAddrWeb').value.trim(), banner_data: byId('qHdrImgData').value, no_banner: byId('qHdrNoBanner').value === '1', footer_data: byId('qFtrImgData').value, no_footer: byId('qFtrNoFooter').value === '1', footer_text: byId('qFtrText').value.trim() },
    cover_intro: byId('qCoverIntro').value, why_us: byId('qWhyUs').value, terms: byId('qTerms').value, notes: byId('qNotes').value,
    shipping_charges: parseFloat(byId('qShipping').value) || 0, additional_charges: parseFloat(byId('qAdditional').value) || 0,
    subtotal: tot.subtotal, total_discount: tot.totalDiscount, taxable_amount: tot.taxableTotal, cgst_total: tot.cgst, sgst_total: tot.sgst, igst_total: tot.igst, grand_total: tot.grandTotal, amount_in_words: tot.words, items
  };
  if (eid) { const ix = db.quotations.findIndex((q) => q.id == eid); if (ix >= 0) db.quotations[ix] = doc; } else db.quotations.unshift(doc);
  await saveQuotationToCloud(doc); showToast('Quotation saved'); previewQuotation(id);
}

function renderQuotationsTable() {
  const s = (byId('quotationSearch').value || '').toLowerCase(), sf = byId('quotationStatusFilter').value;
  const rows = db.quotations.filter((q) => {
    const c = db.customers.find((x) => x.id == q.customer_id) || {};
    return `${q.quotation_number} ${c.name} ${c.company_name} ${q.subject}`.toLowerCase().includes(s) && (!sf || q.status === sf);
  });
  byId('allQuotationsBody').innerHTML = rows.map((q) => {
    const c = db.customers.find((x) => x.id == q.customer_id) || {};
    const opts = ['Draft', 'Pending', 'Sent', 'Accepted', 'Rejected'].map((st) => `<option ${q.status === st ? 'selected' : ''}>${st}</option>`).join('');
    return `<tr><td data-label="Quotation #"><strong>${escapeHtml(q.quotation_number)}</strong></td><td data-label="Date">${formatDate(q.quotation_date)}</td><td data-label="Customer">${escapeHtml(c.name || '')}</td><td data-label="Format"><small>${escapeHtml(getFormatLabel(normalizeFormat(q.format)))}</small></td><td data-label="Amount"><strong>₹${formatMoney(q.grand_total)}</strong></td><td data-label="Status"><select onchange="updateQuotationStatus(${q.id}, this.value)" style="padding:4px 7px; font-size:12px; width:auto;">${opts}</select></td><td class="td-actions"><div class="action-btns"><button class="btn btn-primary btn-sm" onclick="previewQuotation(${q.id})">PDF/Print</button><button class="btn btn-word btn-sm" onclick="downloadWordDocx(${q.id})">Word</button><button class="btn btn-sync btn-sm" onclick="openMultiSyncModal(${q.id})">Sync</button><button class="btn btn-outline btn-sm" onclick="editQuotation(${q.id})">Edit</button><button class="btn btn-danger btn-sm" onclick="deleteQuotation(${q.id})">Delete</button></div></td></tr>`;
  }).join('') || '<tr><td colspan="7" style="text-align:center;">No quotations found.</td></tr>';
}

async function updateQuotationStatus(id, st) { const q = db.quotations.find((x) => x.id == id); if (!q) return; q.status = st; await saveQuotationToCloud(q); showToast(`Status: ${st}`); }
async function deleteQuotation(id) { if (!confirm('Delete quotation?')) return; db.quotations = db.quotations.filter((q) => q.id != id); await deleteQuotationFromCloud(id); renderQuotationsTable(); showToast('Deleted'); }

function previewQuotation(id) {
  activePreviewId = id; refreshFormatSelects();
  const q = db.quotations.find((x) => x.id == id);
  if (q) { byId('previewFormatSelect').value = normalizeFormat(q.format); byId('previewPhotoSize').value = String(q.photo_size || db.settings.product_photo_size || 220); }
  switchView('preview'); renderActivePreview();
}
async function changePreviewFormat(f) { const q = db.quotations.find((x) => x.id == activePreviewId); if (!q) return; q.format = f; await saveQuotationToCloud(q); renderActivePreview(); showToast(`Format: ${getFormatLabel(f)}`); }
async function changePreviewPhotoSize(v) { const q = db.quotations.find((x) => x.id == activePreviewId); if (!q) return; q.photo_size = Number(v) || 220; await saveQuotationToCloud(q); renderActivePreview(); showToast(`Photo: ${q.photo_size}px`); }
function toggleBWMode() { byId('previewContainer').classList.toggle('bw-mode', byId('toggleBW').checked); }
function shareQuotation() {
  const q = db.quotations.find((x) => x.id == activePreviewId); if (!q) return;
  const c = db.customers.find((x) => x.id == q.customer_id) || {}, txt = `Quotation | ${c.name || ''} | ₹${formatMoney(q.grand_total)}`;
  if (navigator.share) navigator.share({ title: 'Quotation', text: txt }).catch(() => {});
  else if (navigator.clipboard) { navigator.clipboard.writeText(txt); showToast('Copied'); }
}

function openQuickHeaderModal() {
  const q = db.quotations.find((x) => x.id == activePreviewId); if (!q) return;
  const s = db.settings, h = q.header_override || {};
  byId('qhTitle').value = h.title || s.company_name || ''; byId('qhCert').value = h.certification ?? s.certification ?? ''; byId('qhTagline').value = h.tagline ?? s.tagline ?? '';
  byId('qhGstin').value = h.gstin ?? s.gstin ?? ''; byId('qhPhone').value = h.phone ?? s.phone ?? ''; byId('qhEmail').value = h.email ?? s.email ?? '';
  byId('qhAddrWeb').value = h.addr_web ?? [s.address, s.website].filter(Boolean).join(' | ');
  byId('qhTitleColor').value = s.header_title_color || '#dc0000'; byId('qhTitleSize').value = s.header_title_size || 42;
  byId('qhInfoColor').value = s.header_info_color || '#1e4e8c'; byId('qhAlign').value = s.header_align || 'left';
  const b = h.no_banner ? '' : (h.banner_data !== undefined && h.banner_data !== '' ? h.banner_data : s.banner_data || '');
  byId('qhBannerData').value = b; byId('qhNoBanner').value = h.no_banner ? '1' : '0'; byId('qhBannerPreview').src = b; byId('qhBannerPreview').style.display = b ? 'block' : 'none';
  const fi = h.no_footer ? '' : (h.footer_data !== undefined && h.footer_data !== '' ? h.footer_data : s.page1_footer_data || '');
  byId('qhFooterData').value = fi; byId('qhNoFooter').value = h.no_footer ? '1' : '0';
  byId('qhFooterText').value = h.footer_text !== undefined && h.footer_text !== '' ? h.footer_text : s.page1_footer_text || '';
  byId('qhFooterPreview').src = fi; byId('qhFooterPreview').style.display = fi ? 'block' : 'none';
  byId('quickHeaderModal').classList.add('open');
}
function closeQuickHeaderModal() { byId('quickHeaderModal').classList.remove('open'); }

async function applyQuickHeader(e) {
  e.preventDefault();
  const q = db.quotations.find((x) => x.id == activePreviewId); if (!q) return;
  const u = { title: byId('qhTitle').value.trim(), certification: byId('qhCert').value.trim(), tagline: byId('qhTagline').value.trim(), gstin: byId('qhGstin').value.trim(), phone: byId('qhPhone').value.trim(), email: byId('qhEmail').value.trim(), addr_web: byId('qhAddrWeb').value.trim(), banner_data: byId('qhBannerData').value, no_banner: byId('qhNoBanner').value === '1', footer_data: byId('qhFooterData').value, no_footer: byId('qhNoFooter').value === '1', footer_text: byId('qhFooterText').value.trim() };
  q.header_override = u; db.settings.header_title_color = byId('qhTitleColor').value; db.settings.header_title_size = Number(byId('qhTitleSize').value) || 42;
  db.settings.header_info_color = byId('qhInfoColor').value; db.settings.header_align = byId('qhAlign').value;
  if (byId('qhSaveDefault').checked) {
    Object.assign(db.settings, { company_name: u.title, certification: u.certification, tagline: u.tagline, gstin: u.gstin, phone: u.phone, email: u.email, address: u.addr_web, website: '', banner_data: u.banner_data, page1_footer_data: u.footer_data, page1_footer_text: u.footer_text });
    await saveSettingsToCloud(db.settings);
  }
  await saveQuotationToCloud(q); closeQuickHeaderModal(); renderActivePreview(); showToast('Updated');
}

function renderCustomHtmlTemplate(cf, q, c, h, stamp, p1F) {
  const showTot = Number(q.grand_total) > 0, s = db.settings, terms = parseSpecLines(q.terms);
  let out = cf.html || '';
  out = out.replace(/\{\{#ITEMS\}\}([\s\S]*?)\{\{\/ITEMS\}\}/g, (_, tpl) => (q.items || []).map((it) => {
    const { basic, gstAmt, total, gst } = calculateItemTotals(it, q.tax_mode), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0, ps = getPhotoSize(q, it);
    return tpl.replace(/\{\{SL\}\}/g, escapeHtml(it.sl_no)).replace(/\{\{NAME\}\}/g, escapeHtml(it.product_name)).replace(/\{\{SPECS\}\}/g, parseSpecLines(it.description).map(escapeHtml).join('<br>')).replace(/\{\{QTY\}\}/g, showTot || hp ? escapeHtml(it.quantity) : '').replace(/\{\{UNIT\}\}/g, showTot || hp ? escapeHtml(it.unit) : '').replace(/\{\{MRP\}\}/g, hp && Number(it.mrp) > 0 ? formatMoney(it.mrp) : '').replace(/\{\{RATE\}\}/g, hp ? formatMoney(it.unit_price) : '').replace(/\{\{BASIC\}\}/g, hp ? formatMoney(basic) : '').replace(/\{\{GST_PCT\}\}/g, hp ? `${gst}%` : '').replace(/\{\{GST_AMT\}\}/g, hp ? formatMoney(gstAmt) : '').replace(/\{\{TOTAL\}\}/g, hp ? formatMoney(total) : '').replace(/\{\{PHOTO\}\}/g, it.image_data ? `<img src="${it.image_data}" style="max-width:${ps}px;max-height:${Math.round(ps * 0.9)}px;object-fit:contain;" />` : '');
  }).join(''));
  const map = { HEADER: renderLetterheadHtml(h), FOOTER: p1F, COMPANY_NAME: escapeHtml(h.title), GSTIN: escapeHtml(h.gstin), PHONE: escapeHtml(h.phone), EMAIL: escapeHtml(h.email), ADDRESS: escapeHtml(h.tagline || h.addr_web), QUOTE_NO: escapeHtml(q.quotation_number), DATE: formatDate(q.quotation_date), VALID_UNTIL: formatDate(q.valid_until), REF_NO: escapeHtml(q.reference_no), SUBJECT: escapeHtml(q.subject), CUSTOMER_NAME: escapeHtml(c.name || ''), CUSTOMER_COMPANY: escapeHtml(c.company_name || ''), CUSTOMER_ADDRESS: escapeHtml(c.address || '').replace(/\n/g, '<br>'), CUSTOMER_GSTIN: escapeHtml(c.gstin || ''), CUSTOMER_PHONE: escapeHtml(c.phone || ''), COVER_INTRO: escapeHtml(q.cover_intro || '').replace(/\n\n/g, '<br><br>').replace(/\n/g, '<br>'), TERMS_LIST: `<ul style="margin-left:22px;">${terms.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`, STAMP: stamp, SIGNATORY: escapeHtml(s.signatory_label || 'Proprietor'), SUBTOTAL: showTot ? formatMoney(q.taxable_amount) : '', TOTAL_GST: showTot ? formatMoney(Number(q.cgst_total || 0) + Number(q.sgst_total || 0) + Number(q.igst_total || 0)) : '', GRAND_TOTAL: showTot ? formatMoney(q.grand_total) : '', AMOUNT_WORDS: showTot ? escapeHtml(q.amount_in_words) : '' };
  Object.entries(map).forEach(([k, v]) => { out = out.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v); });
  return `<div class="a4-page p1-sheet">${out}</div>`;
}

function renderVisualCustomFormat(cf, q, c, h, stamp, p1F, repH, taxB) {
  const v = cf.visual || {}, cols = v.cols || ['sl', 'name', 'qty', 'rate', 'total'], showTot = Number(q.grand_total) > 0, s = db.settings, terms = parseSpecLines(q.terms);
  const hdr = v.hdr === 'lifestyle' ? renderLifestyleHeaderHtml(h) : v.hdr === 'ss' ? renderSSEnterprisesHeaderHtml(h) : renderLetterheadHtml(h);
  const paras = (q.cover_intro || '').split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${escapeHtml(p.trim())}</p>`).join('');
  const toB = v.showTo !== '0' ? `<div class="lh-to-row"><div class="lh-to-box"><strong>To,<br><span style="margin-left:14px;display:inline-block;">${escapeHtml(c.name || '')}<br>${escapeHtml(c.address || '').replace(/\n/g, '<br>')}${c.phone ? `<br>Ph: ${escapeHtml(c.phone)}` : ''}</span></strong></div><div class="lh-date-box"><strong>Date: ${formatDate(q.quotation_date)}</strong>${q.valid_until ? `<div>Valid: ${formatDate(q.valid_until)}</div>` : ''}</div></div>` : `<div style="text-align:right;font-weight:700;margin:8px 0;">DATE: ${formatDate(q.quotation_date)}</div>`;
  const lbl = { sl: 'Sl', name: 'Product & Spec', photo: 'Photo', qty: 'Qty', mrp: 'MRP', rate: 'Rate', basic: 'Basic', gst: 'GST', total: 'Total' };
  const ac = cols.filter((k) => k !== 'specs' || !cols.includes('name')), bS = v.border === 'full' ? 'border:1px solid #222;' : v.border === 'comm' ? 'border:none;border-top:1px solid #222;border-bottom:1px solid #222;' : 'border:none;border-bottom:1px solid #cbd5e1;', tB = v.border === 'clean' ? `border-top:2px solid ${v.color || '#1e3a5f'};` : 'border:1px solid #222;', col = v.color || '#1e3a5f';
  const th = ac.map((k) => `<th style="${bS}padding:7px;color:${col};text-align:${k === 'name' ? 'left' : 'center'};">${lbl[k]}</th>`).join('');
  const rw = (q.items || []).map((it) => {
    const { basic, gstAmt, total, gst } = calculateItemTotals(it, q.tax_mode), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0, ps = getPhotoSize(q, it), sp = parseSpecLines(it.description), spH = cols.includes('specs') && sp.length ? `<ul style="margin:3px 0 0 18px;font-size:12px;">${sp.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>` : '';
    const cm = { sl: `<td style="${bS}padding:6px;text-align:center;">${it.sl_no}</td>`, name: `<td style="${bS}padding:6px;text-align:left;"><strong>${escapeHtml(it.product_name)}</strong>${spH}</td>`, photo: `<td style="${bS}padding:6px;text-align:center;">${it.image_data ? `<img src="${it.image_data}" style="max-width:${Math.min(ps, 150)}px;max-height:110px;object-fit:contain;" />` : ''}</td>`, qty: `<td style="${bS}padding:6px;text-align:center;">${showTot || hp ? `${it.quantity} ${escapeHtml(it.unit)}` : ''}</td>`, mrp: `<td style="${bS}padding:6px;text-align:right;">${hp && Number(it.mrp) > 0 ? formatMoney(it.mrp) : ''}</td>`, rate: `<td style="${bS}padding:6px;text-align:right;">${hp ? formatMoney(it.unit_price) : ''}</td>`, basic: `<td style="${bS}padding:6px;text-align:right;">${hp ? formatMoney(basic) : ''}</td>`, gst: `<td style="${bS}padding:6px;text-align:center;">${hp ? (q.tax_mode === 'inclusive' ? 'INCL.' : `${formatMoney(gstAmt)} (${gst}%)`) : ''}</td>`, total: `<td style="${bS}padding:6px;text-align:right;font-weight:700;">${hp ? formatMoney(total) : ''}</td>` };
    return `<tr>${ac.map((k) => cm[k] || '<td></td>').join('')}</tr>`;
  }).join('');
  const tot = showTot ? `<tr><td colspan="${Math.max(1, ac.length - 1)}" style="border-top:1px solid #222;border-bottom:1px solid #222;padding:7px;text-align:right;font-weight:700;color:${col};">GRAND TOTAL</td><td style="border-top:1px solid #222;border-bottom:1px solid #222;padding:7px;text-align:right;font-weight:700;color:${col};">${formatMoney(q.grand_total)}</td></tr>` : '';
  const tbl = `<table style="width:100%;border-collapse:collapse;font-size:13px;${tB}"><thead><tr>${th}</tr></thead><tbody>${rw}${tot}</tbody></table>${showTot ? `<div style="font-weight:700;margin-top:10px;color:${col};">AMOUNT IN WORDS: ${escapeHtml(q.amount_in_words)}</div>` : ''}`;
  const ft = `<div class="qt-foot"><div class="qt-terms"><div class="qt-terms-t">Terms &amp; Conditions:</div><ul class="qt-terms-ul">${terms.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul></div><div class="qt-sign">${stamp}<div style="font-weight:700;font-size:13px;">${escapeHtml(s.signatory_label || 'Proprietor')}</div></div></div>`;
  const fs = `font-family:${v.font || 'Arial,sans-serif'};`;
  return v.pages === '2'
    ? `<div class="a4-page p1-sheet" style="${fs}"><div>${hdr}${toB}<div class="lh-subj" style="text-decoration:underline;">Sub: ${escapeHtml(q.subject)}</div><div class="lh-body">${paras}</div><div class="lh-contd">Contd...</div></div>${p1F}</div><div class="a4-page" style="${fs}">${repH ? `<div style="margin-bottom:12px;">${hdr}</div>` : ''}${tbl}${taxB}${ft}</div>`
    : `<div class="a4-page p1-sheet" style="${fs}"><div>${hdr}${toB}<div class="lh-subj" style="text-decoration:underline;">Sub: ${escapeHtml(q.subject)}</div><div class="lh-body" style="margin-bottom:10px;">${paras}</div>${tbl}${taxB}${ft}</div>${p1F}</div>`;
}

function renderActivePreview() {
  const q = db.quotations.find((x) => x.id == activePreviewId); if (!q) return;
  const fmt = normalizeFormat(q.format), s = db.settings, c = db.customers.find((x) => x.id == q.customer_id) || {}, hc = resolveHeaderConfig(q);
  const showTax = byId('toggleTaxBox').checked, repH = byId('toggleRepeatHdr').checked, showTot = Number(q.grand_total) > 0;
  byId('previewHeading').textContent = `${c.name || 'Quotation'} (${getFormatLabel(fmt)})`;
  const p1F = renderPage1FooterHtml(hc.footer_data, hc.footer_text, hc.footer_height);
  const stamp = s.stamp_data ? `<img class="qt-stamp" src="${s.stamp_data}" />` : `<div class="qt-stamp-box">${escapeHtml(hc.title.toUpperCase())}<br><span style="font-size:10px;">Authorized Signatory</span></div>`;
  const taxB = showTax && showTot ? `<div class="qt-tax"><div><strong>Tax:</strong> Basic ₹${formatMoney(q.taxable_amount)} | Disc ₹${formatMoney(q.total_discount)} | ${q.supply_type === 'intra' ? `CGST ₹${formatMoney(q.cgst_total)} | SGST ₹${formatMoney(q.sgst_total)}` : `IGST ₹${formatMoney(q.igst_total)}`}</div>${s.bank_details ? `<div><strong>Bank:</strong> ${escapeHtml(s.bank_details)}</div>` : ''}</div>` : '';
  const paras = (q.cover_intro || '').split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${escapeHtml(p.trim())}</p>`).join('');
  const why = parseSpecLines(q.why_us).map((l) => `<li>${escapeHtml(l)}</li>`).join(''), terms = parseSpecLines(q.terms), exA = Number(q.shipping_charges || 0) + Number(q.additional_charges || 0);
  const cf = getCustomFormats().find((x) => x.id === fmt);
  if (cf) {
    byId('previewContainer').innerHTML = cf.mode === 'html' ? renderCustomHtmlTemplate(cf, q, c, hc, stamp, p1F) : renderVisualCustomFormat(cf, q, c, hc, stamp, p1F, repH, taxB);
    setTimeout(scalePreview, 40); return;
  }

  if (fmt === 'fitness_first') {
    const hh = renderLetterheadHtml(hc);
    const p1 = `<div class="a4-page p1-sheet"><div>${hh}<div class="lh-to-row"><div class="lh-to-box"><div>To,</div><div class="lh-cust-lines">${escapeHtml(c.name || '')}\n${escapeHtml(c.address || '')}\n${c.gstin ? `GST NO ${escapeHtml(c.gstin)}` : ''}</div></div><div class="lh-date-box"><div>Date : ${formatDate(q.quotation_date)}</div>${q.valid_until ? `<div style="font-size:13px;">Valid Until : ${formatDate(q.valid_until)}</div>` : ''}${q.reference_no ? `<div style="font-size:13px;">Ref : ${escapeHtml(q.reference_no)}</div>` : ''}</div></div><div class="lh-subj">Sub : ${escapeHtml(q.subject)}</div><div class="lh-body"><div style="margin-bottom:11px;">Dear Sir, Madam,</div>${paras}</div>${why ? `<div class="lh-why-t">Why ${escapeHtml(hc.title)}:</div><ul class="lh-why-ul">${why}</ul>` : ''}<div class="lh-contd">Contd...</div></div>${p1F}</div>`;
    const rows = (q.items || []).map((it) => {
      const sl = parseSpecLines(it.description), sp = sl.length ? `<ul>${sl.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>` : '', { total } = calculateItemTotals(it, q.tax_mode), qn = Number(it.quantity) || 0, hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0, mv = Number(it.mrp) > 0 ? Number(it.mrp) : Number(it.unit_price), pu = qn > 0 ? total / qn : total, ps = getPhotoSize(q, it);
      const off = qn === 1 ? `<div>OFFER PRICE-${formatMoney(total)} Rs</div>` : `<div>OFFER PRICE ${formatMoney(pu)}*${it.quantity}</div><div>=${formatMoney(total)} Rs</div>`;
      return `<tr class="qt-item-row"><td class="qt-sl">${it.sl_no}</td><td><div class="qt-it-title">${escapeHtml(it.product_name)}</div><div class="qt-it-body"><div class="qt-it-spec">${sp}${hp ? `<div class="qt-red"><div>QTY-${it.quantity} ${escapeHtml(it.unit)}</div><div>MRP-${formatMoney(mv)}</div>${off}</div>` : ''}</div>${it.image_data ? `<div class="qt-it-img" style="width:${ps}px;"><img src="${it.image_data}" style="max-height:${Math.round(ps * 0.92)}px;" /></div>` : ''}</div></td></tr>`;
    }).join('');
    const exR = showTot && exA > 0 ? `<tr><td colspan="2" style="padding:6px 12px;font-weight:700;"><div style="display:flex;justify-content:space-between;"><span>SHIPPING &amp; EXTRA CHARGES-</span><span>${formatMoney(exA)}</span></div></td></tr>` : '';
    const totR = showTot ? `<tr class="qt-tot"><td colspan="2"><div style="display:flex;justify-content:space-between;padding:0 18px;"><span>TOTAL-</span><span>${formatMoney(q.grand_total)}</span></div></td></tr><tr class="qt-words"><td colspan="2">AMOUNT IN WORD-${escapeHtml(q.amount_in_words)}</td></tr>` : '';
    byId('previewContainer').innerHTML = `${p1}<div class="a4-page">${repH ? `<div style="margin-bottom:12px;">${hh}</div>` : ''}<table class="qt-tbl"><tbody>${rows}${exR}${totR}</tbody></table>${taxB}<div class="qt-foot"><div class="qt-terms"><div class="qt-terms-t">Terms &amp; Condition-</div><ul class="qt-terms-ul">${terms.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul></div><div class="qt-sign">${stamp}<div style="font-family:Arial;font-size:13px;font-weight:700;">${escapeHtml(s.signatory_label || 'Proprietor')}</div></div></div></div>`;
  } else if (fmt === 'lifestyle_gst') {
    const hh = renderLifestyleHeaderHtml(hc);
    const p1 = `<div class="a4-page p1-sheet"><div>${hh}<div class="lh-to-row"><div class="lh-to-box"><strong>To,<br><span style="margin-left:14px;display:inline-block;">${escapeHtml(c.name || '')}<br>${escapeHtml(c.address || '').replace(/\n/g, '<br>')}${c.phone ? `<br>Ph no -${escapeHtml(c.phone)}` : ''}</span></strong></div><div class="lh-date-box"><strong>Date- ${formatDate(q.quotation_date)}</strong>${q.valid_until ? `<div style="font-size:12.5px;">Valid Until: ${formatDate(q.valid_until)}</div>` : ''}</div></div><div class="lh-subj" style="text-decoration:underline;">Sub: ${escapeHtml(q.subject)}</div><div class="lh-body" style="font-weight:700;">${paras}</div>${why ? `<div class="lh-why-t">Why ${escapeHtml(hc.title.split(' ').slice(0, 2).join(' '))} :</div><ul class="lh-why-ul">${why}</ul>` : ''}<div class="lh-why-t" style="margin-top:24px;">Commercial Terms &amp; Condition :</div><ul class="lh-why-ul" style="font-weight:700;">${terms.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul><div style="font-weight:700;margin-top:30px;">${escapeHtml(q.notes || 'Thanking you,')}</div><div class="lh-contd" style="font-style:normal;margin-top:34px;">Contd...</div></div>${p1F}</div>`;
    let sb = 0, sg = 0;
    const rows = (q.items || []).map((it) => {
      const sl = parseSpecLines(it.description), dh = sl.length ? `<ul style="margin:0 0 4px 18px;padding:0;list-style:disc;font-size:12.5px;line-height:1.4;">${sl.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>` : '', { basic, gstAmt, total, gst } = calculateItemTotals(it, q.tax_mode);
      sb += basic; sg += gstAmt;
      const hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0, hasP = Boolean(it.image_data), ps = getPhotoSize(q, it);
      return `<tbody class="ls-item-pair"><tr><td rowspan="${hasP ? 2 : 1}" style="width:30px;text-align:center;font-weight:700;">${it.sl_no}</td><td rowspan="${hasP ? 2 : 1}" style="width:40%;"><div style="font-weight:700;font-size:14px;margin-bottom:5px;">${escapeHtml(it.product_name)}</div>${dh}</td><td style="text-align:center;font-weight:700;width:54px;">${showTot || hp ? `${String(it.quantity).padStart(2, '0')}<br>${escapeHtml(it.unit)}` : ''}</td><td style="text-align:right;width:76px;">${hp && Number(it.mrp) > 0 ? formatMoney(it.mrp) : ''}</td><td style="text-align:right;width:82px;">${hp ? formatMoney(basic) : ''}</td><td style="text-align:right;width:76px;">${hp ? `${formatMoney(gstAmt)}<br><small>(${gst}%)</small>` : ''}</td><td style="text-align:right;width:86px;font-weight:700;">${hp ? formatMoney(total) : ''}</td></tr>${hasP ? `<tr><td colspan="5" class="ls-photo"><img src="${it.image_data}" style="max-width:${ps}px;max-height:${Math.round(ps * 0.92)}px;" /></td></tr>` : ''}</tbody>`;
    }).join('');
    const exR = showTot && exA > 0 ? `<tr><td colspan="6" style="text-align:right;font-weight:700;padding:6px;">SHIPPING &amp; EXTRA</td><td style="text-align:right;font-weight:700;padding:6px;">${formatMoney(exA)}</td></tr>` : '';
    const sumB = showTot ? `<tbody>${exR}<tr><td colspan="4" style="text-align:right;font-weight:700;padding:8px;">TOTAL</td><td style="text-align:right;font-weight:700;padding:8px;">${formatMoney(sb)}</td><td style="text-align:right;font-weight:700;padding:8px;">${formatMoney(sg)}</td><td style="text-align:right;font-weight:700;padding:8px;">${formatMoney(q.grand_total)}</td></tr><tr><td colspan="7" style="font-weight:700;padding:8px;">AMOUNT IN WORD- ${escapeHtml(q.amount_in_words)}.</td></tr></tbody>` : '';
    byId('previewContainer').innerHTML = `${p1}<div class="a4-page">${repH ? `<div style="margin-bottom:10px;">${hh}</div>` : ''}<p style="text-indent:36px;font-size:14.5px;margin-bottom:10px;">We hope that you will give us an opportunity to serve you and fulfill your requirement through our reputed products.</p><div class="ls-sec">${escapeHtml(q.section_heading || 'GYM EQUIPMENT SECTION')}</div><table class="ls-gym"><thead><tr><th>Sl</th><th>Item Name &amp; Spec</th><th>Qty</th><th>MRP</th><th>BASIC PRICE</th><th>GST</th><th>TOTAL</th></tr></thead>${rows}${sumB}</table>${taxB}<div class="qt-foot"><div class="qt-terms"><ul class="qt-terms-ul" style="margin-left:20px;font-weight:400;">${terms.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul></div><div class="qt-sign"><div style="font-weight:700;font-size:13.5px;margin-bottom:6px;">For ${escapeHtml(hc.title)}</div>${stamp}</div></div></div>`;
  } else if (fmt === 'lifestyle_commercial') {
    const hh = renderLifestyleHeaderHtml(hc);
    const p1 = `<div class="a4-page p1-sheet"><div>${hh}<div class="lh-to-row"><div class="lh-to-box"><strong>To,<br>${escapeHtml(c.name || '')}<br>${escapeHtml(c.address || '').replace(/\n/g, '<br>')}${c.phone ? `<br>Ph no -${escapeHtml(c.phone)}` : ''}</strong></div><div class="lh-date-box"><strong>Date- ${formatDate(q.quotation_date)}</strong>${q.valid_until ? `<div style="font-size:12.5px;">Valid Until: ${formatDate(q.valid_until)}</div>` : ''}</div></div><div class="lh-subj" style="text-decoration:underline;">Sub: ${escapeHtml(q.subject)}</div><div class="lh-body" style="font-weight:700;">${paras}</div><div class="lh-why-t" style="margin-top:24px;">Commercial Terms &amp; Condition :</div><ul class="lh-why-ul" style="font-weight:700;">${terms.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul><div style="font-weight:700;margin-top:30px;">${escapeHtml(q.notes || 'Thanking you,')}</div><div class="lh-contd" style="font-style:normal;margin-top:34px;">Contd...</div></div>${p1F}</div>`;
    const rows = (q.items || []).map((it) => {
      const { total } = calculateItemTotals(it, q.tax_mode), sl = parseSpecLines(it.description), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0;
      const dh = sl.length ? `<ul style="margin:4px 0 2px 18px;padding:0;list-style:disc;font-size:12px;color:#222;line-height:1.35;">${sl.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>` : '';
      return `<tr><td>${it.sl_no}</td><td class="left"><strong>${escapeHtml(it.product_name)}</strong>${dh}</td><td>${showTot || hp ? `${it.quantity} ${escapeHtml(it.unit)}` : ''}</td><td>${hp ? formatMoney(it.unit_price) : ''}</td><td>${hp ? formatMoney(total) : ''}</td></tr>`;
    }).join('');
    const totR = showTot ? `<tr class="tot-line"><td colspan="4" style="text-align:left;padding-left:60px;">TOTAL</td><td>${formatMoney(q.grand_total)}</td></tr>` : '';
    const wrd = showTot ? `<div style="font-family:Arial;font-weight:700;font-size:14px;margin-top:16px;">AMOUNT IN WORD-${escapeHtml(q.amount_in_words)}.</div>` : '';
    byId('previewContainer').innerHTML = `${p1}<div class="a4-page">${repH ? `<div style="margin-bottom:12px;">${hh}</div>` : ''}<table class="ls-comm"><thead><tr><th style="width:45px;">Sl.</th><th>Particular</th><th style="width:90px;">Qty</th><th style="width:110px;">Rate</th><th style="width:115px;">Total</th></tr></thead><tbody>${rows}${totR}</tbody></table>${wrd}${taxB}<div style="text-align:right;margin-top:44px;padding-right:20px;">${stamp}<div style="font-family:Arial;font-weight:700;font-size:13px;">${escapeHtml(s.signatory_label || `FOR ${hc.title.toUpperCase()}`)}</div></div></div>`;
  } else if (fmt === 'fitness_first_table') {
    const hh = renderLetterheadHtml(hc);
    const rows = (q.items || []).map((it) => {
      const { total } = calculateItemTotals(it, q.tax_mode), sl = parseSpecLines(it.description), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0;
      const qt = showTot || hp ? (it.unit && it.unit.toUpperCase() !== 'NOS' ? `${it.quantity} ${escapeHtml(it.unit)}` : `${it.quantity}`) : '';
      const gt = hp ? (q.tax_mode === 'inclusive' ? 'INCLUSIVE' : `${it.gst_rate}% EXTRA`) : '';
      const sh = sl.length ? `<div style="font-weight:400;font-size:11.5px;margin-top:2px;">${sl.map(escapeHtml).join(' | ')}</div>` : '';
      return `<tr><td>${it.sl_no}</td><td>${escapeHtml(it.product_name)}${sh}</td><td>${qt}</td><td>${hp ? formatMoney(it.unit_price) : ''}</td><td>${gt}</td><td>${hp ? formatMoney(total) : ''}</td></tr>`;
    }).join('');
    const totR = showTot ? `<tr><td colspan="2">TOTAL</td><td></td><td></td><td></td><td>${formatMoney(q.grand_total)}</td></tr>` : '';
    const wrd = showTot ? `<div style="font-family:Arial,sans-serif;font-weight:700;font-size:13.5px;margin:16px 0 24px;">IN WORD: ${escapeHtml(q.amount_in_words)}.</div>` : '';
    const fp = (q.cover_intro || '').split(/\n\s*\n/).filter(Boolean).map((p) => `<p style="margin-bottom:10px;text-indent:40px;">${escapeHtml(p.trim())}</p>`).join('');
    byId('previewContainer').innerHTML = `<div class="a4-page p1-sheet" style="font-family:Arial,sans-serif;"><div>${hh}<div style="text-align:right;font-weight:700;font-size:13.5px;margin:10px 0 8px;">DATE-${formatDate(q.quotation_date)}${q.valid_until ? `<div style="font-weight:400;font-size:12px;">Valid Until: ${formatDate(q.valid_until)}</div>` : ''}${q.reference_no ? `<div style="font-weight:400;font-size:12px;">Ref: ${escapeHtml(q.reference_no)}</div>` : ''}</div><div style="text-align:center;font-weight:700;text-decoration:underline;font-size:14.5px;margin-bottom:12px;">Sub: ${escapeHtml(q.subject)}</div><div style="font-size:13.5px;line-height:1.5;margin-bottom:16px;"><div style="margin-bottom:10px;padding-left:28px;">Respected Sir/ Madam,</div>${fp}</div><table class="ff-tbl"><thead><tr><th style="width:52px;">SL no</th><th>Product name</th><th style="width:74px;">QTY</th><th style="width:88px;">Price</th><th style="width:92px;">GST</th><th style="width:98px;">TOTAL</th></tr></thead><tbody>${rows}${totR}</tbody></table>${wrd}${taxB}<div class="qt-foot" style="margin-top:24px;"><div class="qt-terms"><div style="font-weight:700;text-decoration:underline;font-size:13.5px;margin-bottom:8px;">Commercial Terms &amp; Condition:</div><ul style="margin-left:36px;font-weight:700;font-size:13px;line-height:1.65;">${terms.map((l) => `<li style="text-decoration:underline;">${escapeHtml(l)}</li>`).join('')}</ul></div><div class="qt-sign">${stamp}<div style="font-size:13px;font-weight:700;">${escapeHtml(s.signatory_label || 'Proprietor')}</div></div></div></div>${p1F}</div>`;
  } else {
    const hh = renderSSEnterprisesHeaderHtml(hc);
    const rows = (q.items || []).map((it) => {
      const { total } = calculateItemTotals(it, q.tax_mode), sl = parseSpecLines(it.description), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0;
      const dh = sl.length ? `<ul style="margin:4px 0 2px 18px;padding:0;list-style:disc;font-size:12px;color:#222;line-height:1.35;">${sl.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>` : '';
      return `<tr><td style="text-align:center;">${it.sl_no}</td><td><strong>${escapeHtml(it.product_name)}</strong>${dh}</td><td style="text-align:center;">${showTot || hp ? `${it.quantity} ${escapeHtml(it.unit)}` : ''}</td><td style="text-align:right;">${hp ? formatMoney(it.unit_price) : ''}</td><td style="text-align:right;">${hp ? formatMoney(total) : ''}</td></tr>`;
    }).join('');
    const stR = showTot ? `<tr><td colspan="4" style="text-align:center;font-weight:700;">TOTAL</td><td style="text-align:right;font-weight:700;">${formatMoney(q.grand_total)}</td></tr><tr><td colspan="5" style="font-weight:700;">AMOUNT IN WORD-${escapeHtml(q.amount_in_words)}</td></tr>` : '';
    byId('previewContainer').innerHTML = `<div class="a4-page p1-sheet"><div>${hh}<div class="ss-ref"><span>Ref. No. : ${escapeHtml(q.reference_no || '')}</span><span>Date : ${formatDate(q.quotation_date)}${q.valid_until ? ` (Valid: ${formatDate(q.valid_until)})` : ''}</span></div><div style="font-weight:700;font-size:13.5px;margin-bottom:14px;">To,<br>${escapeHtml(c.name || '')}<br>${escapeHtml(c.address || '').replace(/\n/g, '<br>')}${c.phone ? `<br>Ph no -${escapeHtml(c.phone)}` : ''}</div><div class="lh-subj" style="text-decoration:underline;margin:10px 0;">Sub : ${escapeHtml(q.subject)}</div><div style="font-weight:700;font-size:13.5px;margin-bottom:8px;">R/Sir/Madam,</div><div class="lh-body" style="font-weight:700;font-size:13.5px;line-height:1.5;">${paras}</div><div style="text-align:center;font-weight:700;text-decoration:underline;font-size:14.5px;margin:10px 0;">QUOTATION</div><table class="ss-tbl"><thead><tr><th style="width:45px;">Ser</th><th>Particular</th><th style="width:80px;">Qnty</th><th style="width:95px;">RET PER</th><th style="width:105px;">AMOUNT</th></tr></thead><tbody>${rows}${stR}<tr><td colspan="3" style="vertical-align:top;font-weight:700;padding:8px;"><div style="text-decoration:underline;margin-bottom:4px;">TERMS &amp; CONDITION</div>${terms.map((l, i) => `<div>${i + 1}. ${escapeHtml(l)}</div>`).join('')}</td><td colspan="2" style="text-align:center;vertical-align:middle;padding:8px;"><div style="font-weight:700;margin-bottom:8px;">${escapeHtml(s.signatory_label || `FOR ${hc.title.toUpperCase()}`)}</div>${stamp}</td></tr></tbody></table>${taxB}</div>${p1F}</div>`;
  }
  setTimeout(scalePreview, 40);
}

// Word (.docx) OOXML Generator
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
  return t;
})();
function computeCrc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function createDocxZipBlob(entries) {
  const enc = new TextEncoder(), lp = [], cp = []; let off = 0;
  for (const e of entries) {
    const nb = enc.encode(e.name), db = e.data instanceof Uint8Array ? e.data : enc.encode(e.data), crc = computeCrc32(db), sz = db.length;
    const lh = new Uint8Array(30 + nb.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint32(14, crc, true); lv.setUint32(18, sz, true); lv.setUint32(22, sz, true); lv.setUint16(26, nb.length, true);
    lh.set(nb, 30); lp.push(lh, db);
    const cd = new Uint8Array(46 + nb.length), cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint32(16, crc, true); cv.setUint32(20, sz, true); cv.setUint32(24, sz, true); cv.setUint16(28, nb.length, true); cv.setUint32(42, off, true);
    cd.set(nb, 46); cp.push(cd); off += lh.length + sz;
  }
  const cs = cp.reduce((s, p) => s + p.length, 0), eo = new Uint8Array(22), ev = new DataView(eo.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true); ev.setUint32(12, cs, true); ev.setUint32(16, off, true);
  return new Blob([...lp, ...cp, eo], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

function imageUrlToPng(url, maxW, maxH) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    if (/^https?:\/\//i.test(url)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const nw = img.naturalWidth || 200, nh = img.naturalHeight || 200, s = Math.min(maxW / nw, maxH / nh, 1);
        const w = Math.max(1, Math.round(nw * s)), h = Math.max(1, Math.round(nh * s)), c = document.createElement('canvas');
        c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
        c.toBlob(async (b) => resolve(b ? { bytes: new Uint8Array(await b.arrayBuffer()), w, h } : null), 'image/png');
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function wordDrawingXml(rId, id, w, h) {
  const cx = Math.round(w * 9525), cy = Math.round(h * 9525);
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="P${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="i${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

function wordParagraph(text, opts = {}) {
  const { bold = false, italic = false, underline = false, color = '000000', size = 11, font = 'Times New Roman', align = 'left', sb = 0, sa = 80, indent = 0, li = 0, hang = 0, shd = '' } = opts;
  const sz = Math.round(size * 2), ix = indent || li || hang ? `<w:ind${li ? ` w:left="${li}"` : ''}${hang ? ` w:hanging="${hang}"` : ''}${indent ? ` w:firstLine="${indent}"` : ''}/>` : '', sx = shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${shd}"/>` : '';
  return `<w:p><w:pPr><w:jc w:val="${align}"/><w:spacing w:before="${sb}" w:after="${sa}"/>${ix}${sx}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="${escapeXml(font)}" w:hAnsi="${escapeXml(font)}"/>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}${underline ? '<w:u w:val="single"/>' : ''}<w:color w:val="${color.replace('#', '')}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

const wordBullet = (t, o = {}) => wordParagraph(`•  ${t}`, { li: 340, hang: 180, sa: 30, ...o });
const wordCell = (w, c, ex = '') => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${ex}</w:tcPr>${c}</w:tc>`;
const wordTable = (pr, cols, rows) => `<w:tbl><w:tblPr>${pr}</w:tblPr><w:tblGrid>${cols.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows}</w:tbl>`;
const BORDER_NONE = '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
const BORDER_FULL = '<w:tblBorders><w:top w:val="single" w:sz="6" w:color="333333"/><w:left w:val="single" w:sz="6" w:color="333333"/><w:bottom w:val="single" w:sz="6" w:color="333333"/><w:right w:val="single" w:sz="6" w:color="333333"/><w:insideH w:val="single" w:sz="6" w:color="333333"/><w:insideV w:val="single" w:sz="6" w:color="333333"/></w:tblBorders>';
const BORDER_OUTER = '<w:tblBorders><w:top w:val="single" w:sz="6" w:color="222222"/><w:left w:val="single" w:sz="6" w:color="222222"/><w:bottom w:val="single" w:sz="6" w:color="222222"/><w:right w:val="single" w:sz="6" w:color="222222"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
const CELL_ROW_BORDER = '<w:tcBorders><w:top w:val="single" w:sz="6" w:color="222222"/><w:bottom w:val="single" w:sz="6" w:color="222222"/></w:tcBorders>';

function wordStampXml(si, up) {
  if (si) return `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="80" w:after="40"/></w:pPr>${wordDrawingXml(si.rId, si.docPrId, si.w, si.h)}</w:p>`;
  return `${wordTable('<w:tblW w:w="2700" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders><w:top w:val="single" w:sz="12" w:color="1E3A8A"/><w:left w:val="single" w:sz="12" w:color="1E3A8A"/><w:bottom w:val="single" w:sz="12" w:color="1E3A8A"/><w:right w:val="single" w:sz="12" w:color="1E3A8A"/></w:tblBorders>', [2700], `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wordCell(2700, wordParagraph(up, { bold: true, color: '1E3A8A', size: 9.5, font: 'Arial', align: 'center', sa: 20 }) + wordParagraph('Authorized Signatory', { bold: true, color: '1E3A8A', size: 8, font: 'Arial', align: 'center', sa: 0 }), '<w:tcMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar>')}</w:tr>`)}<w:p><w:pPr><w:spacing w:before="0" w:after="30"/></w:pPr></w:p>`;
}

function wordLifestyleHeaderXml(h, bi, li) {
  if (bi) return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wordDrawingXml(bi.rId, bi.docPrId, bi.w, bi.h)}</w:p>`;
  const lc = wordParagraph(h.title, { bold: true, color: '163A84', size: 24, font: 'Arial', sa: 30 }) + (h.certification ? wordParagraph(`■ ${h.certification.replace(/■/g, ' ').trim()}`, { bold: true, color: 'FFFFFF', size: 8.5, font: 'Arial', sb: 20, sa: 40, shd: '163A84' }) : '') + wordParagraph(h.tagline || h.addr_web || '', { bold: true, color: '163A84', size: 10.5, font: 'Arial', sa: 40 });
  const rb = li ? `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="30"/></w:pPr>${wordDrawingXml(li.rId, li.docPrId, li.w, li.h)}</w:p>` : wordTable(`<w:tblW w:w="2500" w:type="dxa"/><w:jc w:val="center"/>${BORDER_NONE}`, [2500], `<w:tr>${wordCell(2500, wordParagraph(h.title.toUpperCase(), { bold: true, color: 'FFFFFF', size: 10.5, font: 'Arial', align: 'center', sa: 0 }), '<w:shd w:val="clear" w:color="auto" w:fill="163A84"/><w:tcMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/></w:tcMar>')}</w:tr>`);
  return `${wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [7000, 2800], `<w:tr>${wordCell(7000, lc)}${wordCell(2800, rb + wordParagraph('An ISO 9001 : 2015', { bold: true, color: '163A84', size: 8.5, font: 'Arial', align: 'center', sb: 30, sa: 0 }))}</w:tr>`)}<w:p><w:pPr><w:spacing w:before="0" w:after="100"/></w:pPr></w:p>`;
}

function wordSSHeaderXml(h, bi, li) {
  if (bi) return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wordDrawingXml(bi.rId, bi.docPrId, bi.w, bi.h)}</w:p>`;
  const top = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [4900, 4900], `<w:tr>${wordCell(4900, wordParagraph(h.gstin ? `GSTIN : ${h.gstin}` : '', { bold: true, size: 9, font: 'Arial', sa: 20 }))}${wordCell(4900, wordParagraph(h.phone ? `Phone : ${h.phone}` : '', { bold: true, size: 9, font: 'Arial', align: 'right', sa: 20 }))}</w:tr>`);
  const mid = wordParagraph(h.title, { bold: true, color: 'CC0000', size: 22, font: 'Georgia', align: 'center', sa: 20 }) + (h.tagline ? wordParagraph(h.tagline, { bold: true, size: 9, font: 'Arial', align: 'center', sa: 20 }) : '') + (h.email ? wordParagraph(`E-mail : ${h.email}`, { bold: true, size: 9, font: 'Arial', align: 'center', sa: 20 }) : '');
  const row = li ? wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [1200, 8600], `<w:tr>${wordCell(1200, `<w:p>${wordDrawingXml(li.rId, li.docPrId, li.w, li.h)}</w:p>`)}${wordCell(8600, mid)}</w:tr>`) : mid;
  return `${top}${row}<w:p><w:pPr><w:pBdr><w:bottom w:val="double" w:sz="12" w:space="1" w:color="CC0000"/></w:pBdr><w:spacing w:before="0" w:after="80"/></w:pPr></w:p>`;
}

async function htmlDomToWordXml(htmlStr, regFn) {
  const box = document.createElement('div'); box.innerHTML = htmlStr;
  async function walk(parent) {
    let xml = '';
    for (const el of parent.children) {
      const tag = el.tagName;
      if (tag === 'IMG') { const p = await regFn(el.src, 540, 220); if (p) xml += `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wordDrawingXml(p.rId, p.docPrId, p.w, p.h)}</w:p>`; }
      else if (tag === 'TABLE') {
        const trs = [...el.querySelectorAll(':scope > tr, :scope > thead > tr, :scope > tbody > tr')]; if (!trs.length) continue;
        const maxC = Math.max(...trs.map((tr) => [...tr.children].reduce((s, c) => s + (Number(c.getAttribute('colspan')) || 1), 0)), 1), cw = Math.floor(9800 / maxC);
        let rx = '';
        for (const tr of trs) {
          let cx = '';
          for (const td of tr.children) {
            const sp = Number(td.getAttribute('colspan')) || 1, w = cw * sp, isH = td.tagName === 'TH', im = td.querySelector('img');
            let cc = '';
            if (im) { const p = await regFn(im.src, 140, 110); cc = p ? `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wordDrawingXml(p.rId, p.docPrId, p.w, p.h)}</w:p>` : '<w:p/>'; }
            else cc = wordParagraph(td.innerText.trim(), { bold: isH || /strong|b/i.test(td.innerHTML), size: 10, font: 'Arial', align: isH ? 'center' : 'left', sa: 30 });
            cx += wordCell(w, cc, sp > 1 ? `<w:gridSpan w:val="${sp}"/>` : '');
          }
          rx += `<w:tr>${cx}</w:tr>`;
        }
        xml += `${wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_FULL}`, Array(maxC).fill(cw), rx)}<w:p/>`;
      } else if (tag === 'UL' || tag === 'OL') {
        [...el.querySelectorAll('li')].forEach((li, i) => { xml += tag === 'OL' ? wordParagraph(`${i + 1}. ${li.innerText.trim()}`, { size: 10.5, li: 340, sa: 30 }) : wordBullet(li.innerText.trim(), { size: 10.5 }); });
      } else if (el.children.length && el.querySelector('table, ul, ol, img, div, p')) xml += await walk(el);
      else { const tx = el.innerText.trim(); if (tx) xml += wordParagraph(tx, { bold: /strong|b/i.test(el.innerHTML) || el.style.fontWeight === '700', align: el.style.textAlign === 'center' ? 'center' : el.style.textAlign === 'right' ? 'right' : 'left', size: 10.5, sa: 60 }); }
    }
    return xml;
  }
  return walk(box);
}

async function downloadWordDocx(id) {
  const q = db.quotations.find((x) => x.id == id); if (!q) return;
  const fmt = normalizeFormat(q.format), s = db.settings, c = db.customers.find((x) => x.id == q.customer_id) || {}, h = resolveHeaderConfig(q);
  showToast('Generating Word (.docx)...');
  const media = [], rels = []; let rN = 1, pN = 1;
  async function reg(url, mw, mh) {
    const png = await imageUrlToPng(url, mw, mh); if (!png) return null;
    const rId = `rId${rN++}`, fn = `media/image${media.length + 1}.png`;
    media.push({ name: `word/${fn}`, data: png.bytes });
    rels.push(`<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${fn}"/>`);
    return { rId, docPrId: pN++, w: png.w, h: png.h };
  }
  const bi = h.banner_data ? await reg(h.banner_data, 640, h.header_height || 145) : null;
  const li = !bi && h.logo_data ? await reg(h.logo_data, 75, 75) : null;
  const fi = h.footer_data ? await reg(h.footer_data, 640, h.footer_height || 95) : null;
  const si = s.stamp_data ? await reg(s.stamp_data, 140, 85) : null;
  const itemImgs = [];
  for (const it of q.items || []) { const ps = getPhotoSize(q, it); itemImgs.push(it.image_data ? await reg(it.image_data, Math.round(ps * 0.88), Math.round(ps * 0.82)) : null); }

  const showTot = Number(q.grand_total) > 0, exA = Number(q.shipping_charges || 0) + Number(q.additional_charges || 0);
  const tc = (h.title_color || '#dc0000').replace('#', ''), ic = (h.info_color || '#1e4e8c').replace('#', ''), tsz = Math.max(20, Math.round((Number(h.title_size) || 42) * 0.72)), al = h.align === 'center' ? 'center' : 'left';
  let hdrX = '';
  if (bi) hdrX = `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wordDrawingXml(bi.rId, bi.docPrId, bi.w, bi.h)}</w:p>`;
  else {
    const l3 = [h.gstin ? `GST NO. ${h.gstin}` : '', h.phone ? `Ph. : ${h.phone}` : '', h.email ? `Email : ${h.email}` : ''].filter(Boolean).join(', ');
    const txt = wordParagraph(h.title, { bold: true, color: tc, size: tsz, font: 'Georgia', align: al, sa: 30 }) + (h.certification ? wordParagraph(h.certification, { bold: true, color: ic, size: 10, font: 'Arial', align: al, sa: 20 }) : '') + (h.tagline ? wordParagraph(h.tagline, { bold: true, color: ic, size: 9.5, font: 'Arial', align: al, sa: 20 }) : '') + (l3 ? wordParagraph(l3, { bold: true, color: ic, size: 10, font: 'Arial', align: al, sa: 20 }) : '') + (h.addr_web ? wordParagraph(h.addr_web, { bold: true, color: ic, size: 9, font: 'Arial', align: al, sa: 60 }) : '');
    hdrX = li ? wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [1400, 8400], `<w:tr>${wordCell(1400, `<w:p>${wordDrawingXml(li.rId, li.docPrId, li.w, li.h)}</w:p>`)}${wordCell(8400, txt)}</w:tr>`) : txt;
  }

  const cl = [c.name || '', ...(c.address || '').split('\n'), c.gstin ? `GST NO ${c.gstin}` : ''].filter(Boolean), rm = [`Date : ${formatDate(q.quotation_date)}`];
  if (q.valid_until) rm.push(`Valid Until : ${formatDate(q.valid_until)}`); if (q.reference_no) rm.push(`Ref : ${q.reference_no}`);
  const toR = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [6000, 3800], `<w:tr>${wordCell(6000, wordParagraph('To,', { bold: true, size: 11.5, sa: 20 }) + cl.map((l) => wordParagraph(l, { bold: true, size: 11, indent: 260, sa: 20 })).join(''))}${wordCell(3800, rm.map((l) => wordParagraph(l, { bold: true, size: 11, align: 'right', sa: 20 })).join(''))}</w:tr>`);
  const lsl = [c.name || '', ...(c.address || '').split('\n'), c.phone ? `Ph no -${c.phone}` : ''].filter(Boolean), lsr = [`Date- ${formatDate(q.quotation_date)}`];
  if (q.valid_until) lsr.push(`Valid Until: ${formatDate(q.valid_until)}`);
  const lsTo = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [6000, 3800], `<w:tr>${wordCell(6000, wordParagraph('To,', { bold: true, size: 11, sa: 20 }) + lsl.map((l) => wordParagraph(l, { bold: true, size: 11, sa: 20 })).join(''))}${wordCell(3800, lsr.map((l, i) => wordParagraph(l, { bold: i === 0, size: i === 0 ? 11 : 10, align: 'right', sa: 20 })).join(''))}</w:tr>`);
  const boldC = fmt === 'lifestyle_gst' || fmt === 'lifestyle_commercial' || fmt === 'ss_enterprises';
  const paras = (q.cover_intro || '').split(/\n\s*\n/).filter(Boolean).map((p) => wordParagraph(p.trim(), { bold: boldC, size: 11, align: 'both', indent: 440, sa: 110 })).join('');
  const whyL = parseSpecLines(q.why_us), terms = parseSpecLines(q.terms);
  const p1F = (fi ? `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="100" w:after="30"/></w:pPr>${wordDrawingXml(fi.rId, fi.docPrId, fi.w, fi.h)}</w:p>` : '') + (h.footer_text ? wordParagraph(h.footer_text, { bold: true, color: ic, size: 9.5, font: 'Arial', align: 'center', sa: 30 }) : '');
  const pb = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>', spc = '<w:p><w:pPr><w:spacing w:before="220" w:after="60"/></w:pPr></w:p>', stBox = wordStampXml(si, h.title.toUpperCase());

  let body = '';
  const cf = getCustomFormats().find((x) => x.id === fmt);
  if (cf) {
    if (cf.mode === 'html') {
      const stH = s.stamp_data ? `<img src="${s.stamp_data}" />` : `<div><strong>${escapeHtml(h.title.toUpperCase())}</strong><br>Authorized Signatory</div>`;
      body = await htmlDomToWordXml(renderCustomHtmlTemplate(cf, q, c, h, stH, renderPage1FooterHtml(h.footer_data, h.footer_text, h.footer_height)), reg);
    } else {
      const v = cf.visual || {}, cols = (v.cols || ['sl', 'name', 'qty', 'rate', 'total']).filter((k) => k !== 'specs' || !(v.cols || []).includes('name'));
      const ch = v.hdr === 'lifestyle' ? wordLifestyleHeaderXml(h, bi, li) : v.hdr === 'ss' ? wordSSHeaderXml(h, bi, li) : hdrX;
      const ct = v.showTo !== '0' ? lsTo : wordParagraph(`DATE: ${formatDate(q.quotation_date)}`, { bold: true, align: 'right', sa: 60 }), cw = Math.floor(9800 / Math.max(cols.length, 1)), colT = { sl: 'Sl', name: 'Product & Spec', photo: 'Photo', qty: 'Qty', mrp: 'MRP', rate: 'Rate', basic: 'Basic', gst: 'GST', total: 'Total' };
      const hd = `<w:tr>${cols.map((k) => wordCell(cw, wordParagraph(colT[k] || k, { bold: true, align: 'center', sa: 30 }), v.border === 'comm' ? CELL_ROW_BORDER : '')).join('')}</w:tr>`;
      const rws = (q.items || []).map((it, ix) => {
        const { basic, gstAmt, total, gst } = calculateItemTotals(it, q.tax_mode), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0, pi = itemImgs[ix];
        const sp = (v.cols || []).includes('specs') ? parseSpecLines(it.description).map((l) => wordBullet(l, { size: 9.5, li: 280, sa: 20 })).join('') : '';
        const cm = { sl: wordParagraph(String(it.sl_no), { align: 'center' }), name: wordParagraph(it.product_name, { bold: true, sa: 20 }) + sp, photo: pi ? `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wordDrawingXml(pi.rId, pi.docPrId, Math.min(pi.w, 120), Math.min(pi.h, 95))}</w:p>` : '<w:p/>', qty: wordParagraph(showTot || hp ? `${it.quantity} ${it.unit}` : '', { align: 'center' }), mrp: wordParagraph(hp && Number(it.mrp) > 0 ? formatMoney(it.mrp) : '', { align: 'right' }), rate: wordParagraph(hp ? formatMoney(it.unit_price) : '', { align: 'right' }), basic: wordParagraph(hp ? formatMoney(basic) : '', { align: 'right' }), gst: wordParagraph(hp ? (q.tax_mode === 'inclusive' ? 'INCL.' : `${formatMoney(gstAmt)} (${gst}%)`) : '', { align: 'center' }), total: wordParagraph(hp ? formatMoney(total) : '', { bold: true, align: 'right' }) };
        return `<w:tr>${cols.map((k) => wordCell(cw, cm[k] || '<w:p/>')).join('')}</w:tr>`;
      }).join('');
      const tr = showTot ? `<w:tr>${cols.length > 1 ? wordCell(cw * (cols.length - 1), wordParagraph('GRAND TOTAL', { bold: true, align: 'right' }), `<w:gridSpan w:val="${cols.length - 1}"/>${v.border === 'comm' ? CELL_ROW_BORDER : ''}`) : ''}${wordCell(cw, wordParagraph(formatMoney(q.grand_total), { bold: true, align: 'right' }), v.border === 'comm' ? CELL_ROW_BORDER : '')}</w:tr>` : '';
      const tbl = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${v.border === 'comm' ? BORDER_OUTER : BORDER_FULL}`, cols.map(() => cw), hd + rws + tr);
      const ftr = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [6200, 3600], `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wordCell(6200, wordParagraph('Terms & Conditions:', { bold: true, underline: true, sa: 60 }) + terms.map((l) => wordBullet(l, { sa: 30 })).join(''), '<w:vAlign w:val="bottom"/>')}${wordCell(3600, stBox + wordParagraph(s.signatory_label || 'Proprietor', { bold: true, size: 10, font: 'Arial', align: 'center', sb: 20, sa: 0 }), '<w:vAlign w:val="bottom"/>')}</w:tr>`);
      const wrd = showTot ? wordParagraph(`AMOUNT IN WORDS: ${q.amount_in_words}`, { bold: true, sb: 100, sa: 80 }) : '';
      body = v.pages === '2' ? ch + ct + wordParagraph(`Sub: ${q.subject}`, { bold: true, underline: true, align: 'center', sb: 100, sa: 100 }) + paras + wordParagraph('Contd...', { bold: true, align: 'right', sb: 160 }) + p1F + pb + tbl + wrd + spc + ftr : ch + ct + wordParagraph(`Sub: ${q.subject}`, { bold: true, underline: true, align: 'center', sb: 80, sa: 80 }) + paras + tbl + wrd + spc + ftr + p1F;
    }
  } else if (fmt === 'ss_enterprises') {
    const sh = wordSSHeaderXml(h, bi, li), ref = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [4900, 4900], `<w:tr>${wordCell(4900, wordParagraph(`Ref. No. : ${q.reference_no || ''}`, { bold: true, italic: true, size: 10.5, sa: 40 }))}${wordCell(4900, wordParagraph(`Date : ${formatDate(q.quotation_date)}${q.valid_until ? ` (Valid: ${formatDate(q.valid_until)})` : ''}`, { bold: true, italic: true, size: 10.5, align: 'right', sa: 40 }))}</w:tr>`);
    const rws = (q.items || []).map((it) => {
      const { total } = calculateItemTotals(it, q.tax_mode), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0, sx = parseSpecLines(it.description).map((l) => wordBullet(l, { size: 9.5, li: 280, sa: 20 })).join('');
      return `<w:tr>${wordCell(650, wordParagraph(String(it.sl_no), { align: 'center', size: 10.5 }))}${wordCell(4550, wordParagraph(it.product_name, { bold: true, size: 10.5, sa: 30 }) + sx)}${wordCell(1300, wordParagraph(showTot || hp ? `${it.quantity} ${it.unit}` : '', { align: 'center', size: 10.5 }))}${wordCell(1600, wordParagraph(hp ? formatMoney(it.unit_price) : '', { align: 'right', size: 10.5 }))}${wordCell(1700, wordParagraph(hp ? formatMoney(total) : '', { align: 'right', size: 10.5 }))}</w:tr>`;
    }).join('');
    const stR = showTot ? `<w:tr>${wordCell(8100, wordParagraph('TOTAL', { bold: true, align: 'center' }), '<w:gridSpan w:val="4"/>')}${wordCell(1700, wordParagraph(formatMoney(q.grand_total), { bold: true, align: 'right' }))}</w:tr><w:tr>${wordCell(9800, wordParagraph(`AMOUNT IN WORD-${q.amount_in_words}`, { bold: true, size: 10.5 }), '<w:gridSpan w:val="5"/>')}</w:tr>` : '';
    const tbl = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_FULL}`, [650, 4550, 1300, 1600, 1700], `<w:tr>${wordCell(650, wordParagraph('Ser', { bold: true, align: 'center' }))}${wordCell(4550, wordParagraph('Particular', { bold: true, align: 'center' }))}${wordCell(1300, wordParagraph('Qnty', { bold: true, align: 'center' }))}${wordCell(1600, wordParagraph('RET PER', { bold: true, align: 'center' }))}${wordCell(1700, wordParagraph('AMOUNT', { bold: true, align: 'center' }))}</w:tr>${rws}${stR}<w:tr><w:trPr><w:cantSplit/></w:trPr>${wordCell(6500, wordParagraph('TERMS & CONDITION', { bold: true, underline: true, sa: 60 }) + terms.map((l, i) => wordParagraph(`${i + 1}. ${l}`, { bold: true, size: 10.5, sa: 30 })).join(''), '<w:gridSpan w:val="3"/><w:vAlign w:val="top"/>')}${wordCell(3300, wordParagraph(s.signatory_label || `FOR ${h.title.toUpperCase()}`, { bold: true, size: 10, font: 'Arial', align: 'center', sa: 60 }) + stBox, '<w:gridSpan w:val="2"/><w:vAlign w:val="center"/>')}</w:tr>`);
    body = sh + ref + wordParagraph('To,', { bold: true, size: 10.5, sa: 10 }) + lsl.map((l) => wordParagraph(l, { bold: true, size: 10.5, sa: 10 })).join('') + wordParagraph(`Sub : ${q.subject}`, { bold: true, underline: true, align: 'center', sb: 80, sa: 80 }) + wordParagraph('R/Sir/Madam,', { bold: true, size: 10.5, sa: 60 }) + paras + wordParagraph('QUOTATION', { bold: true, underline: true, align: 'center', sb: 80, sa: 80 }) + tbl + p1F;
  } else if (fmt === 'fitness_first_table') {
    const rws = (q.items || []).map((it) => {
      const { total } = calculateItemTotals(it, q.tax_mode), sl = parseSpecLines(it.description), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0;
      const qt = showTot || hp ? (it.unit && it.unit.toUpperCase() !== 'NOS' ? `${it.quantity} ${it.unit}` : `${it.quantity}`) : '', gt = hp ? (q.tax_mode === 'inclusive' ? 'INCLUSIVE' : `${it.gst_rate}% EXTRA`) : '', sx = sl.length ? wordParagraph(sl.join(' | '), { font: 'Arial', size: 8.5, align: 'center', sa: 20 }) : '';
      return `<w:tr>${wordCell(700, wordParagraph(String(it.sl_no), { bold: true, font: 'Arial', size: 10, align: 'center', sa: 20 }), '<w:vAlign w:val="center"/>')}${wordCell(3550, wordParagraph(it.product_name, { bold: true, font: 'Arial', size: 10, align: 'center', sa: 20 }) + sx, '<w:vAlign w:val="center"/>')}${wordCell(1100, wordParagraph(qt, { bold: true, font: 'Arial', size: 10, align: 'center', sa: 20 }), '<w:vAlign w:val="center"/>')}${wordCell(1450, wordParagraph(hp ? formatMoney(it.unit_price) : '', { bold: true, font: 'Arial', size: 10, align: 'center', sa: 20 }), '<w:vAlign w:val="center"/>')}${wordCell(1450, wordParagraph(gt, { bold: true, font: 'Arial', size: 10, align: 'center', sa: 20 }), '<w:vAlign w:val="center"/>')}${wordCell(1550, wordParagraph(hp ? formatMoney(total) : '', { bold: true, font: 'Arial', size: 10, align: 'center', sa: 20 }), '<w:vAlign w:val="center"/>')}</w:tr>`;
    }).join('');
    const hd = `<w:tr>${wordCell(700, wordParagraph('SL no', { bold: true, underline: true, font: 'Arial', size: 10.5, align: 'center', sa: 30 }))}${wordCell(3550, wordParagraph('Product name', { bold: true, underline: true, font: 'Arial', size: 10.5, align: 'center', sa: 30 }))}${wordCell(1100, wordParagraph('QTY', { bold: true, underline: true, font: 'Arial', size: 10.5, align: 'center', sa: 30 }))}${wordCell(1450, wordParagraph('Price', { bold: true, underline: true, font: 'Arial', size: 10.5, align: 'center', sa: 30 }))}${wordCell(1450, wordParagraph('GST', { bold: true, underline: true, font: 'Arial', size: 10.5, align: 'center', sa: 30 }))}${wordCell(1550, wordParagraph('TOTAL', { bold: true, underline: true, font: 'Arial', size: 10.5, align: 'center', sa: 30 }))}</w:tr>`;
    const tr = showTot ? `<w:tr>${wordCell(4250, wordParagraph('TOTAL', { bold: true, font: 'Arial', size: 10.5, align: 'center', sa: 20 }), '<w:gridSpan w:val="2"/>')}${wordCell(1100, '<w:p/>')}${wordCell(1450, '<w:p/>')}${wordCell(1450, '<w:p/>')}${wordCell(1550, wordParagraph(formatMoney(q.grand_total), { bold: true, font: 'Arial', size: 10.5, align: 'center', sa: 20 }))}</w:tr>` : '';
    const tbl = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_FULL}<w:tblCellMar><w:top w:w="65" w:type="dxa"/><w:bottom w:w="65" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>`, [700, 3550, 1100, 1450, 1450, 1550], hd + rws + tr);
    const ftr = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [6200, 3600], `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wordCell(6200, wordParagraph('Commercial Terms & Condition:', { bold: true, underline: true, font: 'Arial', size: 10.5, sa: 70 }) + terms.map((l) => wordBullet(l, { bold: true, underline: true, font: 'Arial', size: 10, li: 380, sa: 35 })).join(''), '<w:vAlign w:val="bottom"/>')}${wordCell(3600, stBox + wordParagraph(s.signatory_label || 'Proprietor', { bold: true, size: 10, font: 'Arial', align: 'center', sb: 20, sa: 0 }), '<w:vAlign w:val="bottom"/>')}</w:tr>`);
    const fp = (q.cover_intro || '').split(/\n\s*\n/).filter(Boolean).map((p) => wordParagraph(p.trim(), { font: 'Arial', size: 10.5, indent: 440, sa: 90 })).join('');
    body = hdrX + wordParagraph(`DATE-${formatDate(q.quotation_date)}`, { bold: true, font: 'Arial', size: 10.5, align: 'right', sb: 60, sa: 80 }) + wordParagraph(`Sub: ${q.subject}`, { bold: true, underline: true, font: 'Arial', size: 11, align: 'center', sa: 110 }) + wordParagraph('Respected Sir/ Madam,', { font: 'Arial', size: 10.5, indent: 320, sa: 80 }) + fp + tbl + (showTot ? wordParagraph(`IN WORD: ${q.amount_in_words}.`, { bold: true, font: 'Arial', size: 10.5, sb: 140, sa: 120 }) : '') + spc + ftr + p1F;
  } else if (fmt === 'lifestyle_commercial') {
    const lsh = wordLifestyleHeaderXml(h, bi, li);
    const rws = (q.items || []).map((it) => {
      const { total } = calculateItemTotals(it, q.tax_mode), hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0, sx = parseSpecLines(it.description).map((l) => wordBullet(l, { size: 9.5, li: 280, sa: 20 })).join('');
      return `<w:tr>${wordCell(700, wordParagraph(String(it.sl_no), { align: 'center', sa: 40 }))}${wordCell(4500, wordParagraph(it.product_name, { bold: true, sa: 30 }) + sx)}${wordCell(1300, wordParagraph(showTot || hp ? `${it.quantity} ${it.unit}` : '', { align: 'center', sa: 40 }))}${wordCell(1600, wordParagraph(hp ? formatMoney(it.unit_price) : '', { align: 'center', sa: 40 }))}${wordCell(1700, wordParagraph(hp ? formatMoney(total) : '', { align: 'center', sa: 40 }))}</w:tr>`;
    }).join('');
    const tr = showTot ? `<w:tr>${wordCell(8100, wordParagraph('TOTAL', { bold: true, indent: 750, sa: 40 }), `<w:gridSpan w:val="4"/>${CELL_ROW_BORDER}`)}${wordCell(1700, wordParagraph(formatMoney(q.grand_total), { bold: true, align: 'center', sa: 40 }), CELL_ROW_BORDER)}</w:tr>` : '';
    const tbl = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_OUTER}<w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar>`, [700, 4500, 1300, 1600, 1700], `<w:tr>${wordCell(700, wordParagraph('Sl.', { bold: true, align: 'center', sa: 30 }), CELL_ROW_BORDER)}${wordCell(4500, wordParagraph('Particular', { bold: true, align: 'center', sa: 30 }), CELL_ROW_BORDER)}${wordCell(1300, wordParagraph('Qty', { bold: true, align: 'center', sa: 30 }), CELL_ROW_BORDER)}${wordCell(1600, wordParagraph('Rate', { bold: true, align: 'center', sa: 30 }), CELL_ROW_BORDER)}${wordCell(1700, wordParagraph('Total', { bold: true, align: 'center', sa: 30 }), CELL_ROW_BORDER)}</w:tr>${rws}${tr}`);
    const sgn = stBox + wordParagraph(s.signatory_label || `FOR ${h.title.toUpperCase()}`, { bold: true, size: 10, font: 'Arial', align: 'center', sb: 20, sa: 0 });
    body = lsh + lsTo + wordParagraph(`Sub: ${q.subject}`, { bold: true, underline: true, align: 'center', sb: 140, sa: 140 }) + paras + wordParagraph('Commercial Terms & Condition :', { bold: true, underline: true, sb: 180, sa: 80 }) + terms.map((l) => wordBullet(l, { bold: true, li: 520, sa: 40 })).join('') + wordParagraph(q.notes || 'Thanking you,', { bold: true, sb: 240, sa: 80 }) + wordParagraph('Contd...', { bold: true, align: 'right', sb: 240 }) + p1F + pb + tbl + (showTot ? wordParagraph(`AMOUNT IN WORD-${q.amount_in_words}.`, { bold: true, font: 'Arial', size: 10.5, sb: 180, sa: 120 }) : '') + spc + wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [6200, 3600], `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wordCell(6200, '<w:p/>')}${wordCell(3600, sgn, '<w:vAlign w:val="bottom"/>')}</w:tr>`);
  } else if (fmt === 'lifestyle_gst') {
    const lsh = wordLifestyleHeaderXml(h, bi, li); let sb = 0, sg = 0;
    const rws = (q.items || []).map((it, ix) => {
      const pi = itemImgs[ix], sp = parseSpecLines(it.description).map((l) => wordBullet(l, { size: 10, li: 300, sa: 20 })).join(''), { basic, gstAmt, total, gst } = calculateItemTotals(it, q.tax_mode);
      sb += basic; sg += gstAmt; const hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0;
      return `<w:tr>${wordCell(450, wordParagraph(String(it.sl_no), { bold: true, align: 'center' }), pi ? '<w:vMerge w:val="restart"/>' : '')}${wordCell(3450, wordParagraph(it.product_name, { bold: true, size: 11.5 }) + sp, pi ? '<w:vMerge w:val="restart"/>' : '')}${wordCell(800, wordParagraph(showTot || hp ? `${it.quantity} ${it.unit}` : '', { bold: true, align: 'center', size: 9.5 }))}${wordCell(1200, wordParagraph(hp && Number(it.mrp) > 0 ? formatMoney(it.mrp) : '', { align: 'right', size: 9.5 }))}${wordCell(1350, wordParagraph(hp ? formatMoney(basic) : '', { align: 'right', size: 9.5 }))}${wordCell(1200, wordParagraph(hp ? `${formatMoney(gstAmt)} (${gst}%)` : '', { align: 'right', size: 9 }))}${wordCell(1350, wordParagraph(hp ? formatMoney(total) : '', { bold: true, align: 'right', size: 9.5 }))}</w:tr>` + (pi ? `<w:tr>${wordCell(450, '<w:p/>', '<w:vMerge/>')}${wordCell(3450, '<w:p/>', '<w:vMerge/>')}${wordCell(5900, `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wordDrawingXml(pi.rId, pi.docPrId, pi.w, pi.h)}</w:p>`, '<w:gridSpan w:val="5"/>')}</w:tr>` : '');
    }).join('');
    const gh = `<w:tr>${wordCell(450, wordParagraph('Sl', { bold: true, align: 'center' }))}${wordCell(3450, wordParagraph('Item Name & Spec', { bold: true, align: 'center' }))}${wordCell(800, wordParagraph('Qty', { bold: true, align: 'center' }))}${wordCell(1200, wordParagraph('MRP', { bold: true, align: 'center' }))}${wordCell(1350, wordParagraph('BASIC PRICE', { bold: true, align: 'center', size: 10 }))}${wordCell(1200, wordParagraph('GST', { bold: true, align: 'center' }))}${wordCell(1350, wordParagraph('TOTAL', { bold: true, align: 'center' }))}</w:tr>`;
    const ex = showTot && exA > 0 ? `<w:tr>${wordCell(8450, wordParagraph('SHIPPING & EXTRA CHARGES', { bold: true, align: 'right' }), '<w:gridSpan w:val="6"/>')}${wordCell(1350, wordParagraph(formatMoney(exA), { bold: true, align: 'right' }))}</w:tr>` : '';
    const gt = showTot ? `${ex}<w:tr>${wordCell(5900, wordParagraph('TOTAL', { bold: true, align: 'right' }), '<w:gridSpan w:val="4"/>')}${wordCell(1350, wordParagraph(formatMoney(sb), { bold: true, align: 'right' }))}${wordCell(1200, wordParagraph(formatMoney(sg), { bold: true, align: 'right' }))}${wordCell(1350, wordParagraph(formatMoney(q.grand_total), { bold: true, align: 'right' }))}</w:tr><w:tr>${wordCell(9800, wordParagraph(`AMOUNT IN WORD- ${q.amount_in_words}.`, { bold: true }), '<w:gridSpan w:val="7"/>')}</w:tr>` : '';
    const tbl = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_FULL}`, [450, 3450, 800, 1200, 1350, 1200, 1350], gh + rws + gt);
    const ftr = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [6200, 3600], `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wordCell(6200, terms.length ? terms.map((l) => wordBullet(l, { italic: true, size: 10.5, li: 340, sa: 40 })).join('') : '<w:p/>', '<w:vAlign w:val="bottom"/>')}${wordCell(3600, wordParagraph(`For ${h.title}`, { bold: true, size: 10.5, align: 'center', sa: 60 }) + stBox, '<w:vAlign w:val="bottom"/>')}</w:tr>`);
    const gw = whyL.length ? wordParagraph(`Why ${h.title.split(' ').slice(0, 2).join(' ')} :`, { bold: true, underline: true, sb: 120, sa: 60 }) + whyL.map((l) => wordBullet(l, { li: 520 })).join('') : '';
    body = lsh + lsTo + wordParagraph(`Sub: ${q.subject}`, { bold: true, underline: true, align: 'center', sb: 120, sa: 120 }) + paras + gw + wordParagraph('Commercial Terms & Condition :', { bold: true, underline: true, sb: 140, sa: 80 }) + terms.map((l) => wordBullet(l, { bold: true, li: 520 })).join('') + wordParagraph(q.notes || 'Thanking you,', { bold: true, sb: 180 }) + wordParagraph('Contd...', { bold: true, align: 'right', sb: 180 }) + p1F + pb + wordParagraph('We hope that you will give us an opportunity to serve you and fulfill your requirement through our reputed products.', { indent: 440, sa: 100 }) + wordParagraph(q.section_heading || 'GYM EQUIPMENT SECTION', { bold: true, underline: true, color: 'CC0000', size: 12, sa: 100 }) + tbl + spc + ftr;
  } else {
    const rws = (q.items || []).map((it, ix) => {
      const sx = parseSpecLines(it.description).map((l) => wordBullet(l, { size: 10.5, li: 360, sa: 25 })).join(''), { total } = calculateItemTotals(it, q.tax_mode), qn = Number(it.quantity) || 0, hp = Number(it.unit_price) > 0 || Number(it.mrp) > 0 || Number(total) > 0;
      const mv = Number(it.mrp) > 0 ? Number(it.mrp) : Number(it.unit_price), pu = qn > 0 ? total / qn : total;
      const off = qn === 1 ? wordParagraph(`OFFER PRICE-${formatMoney(total)} Rs`, { bold: true, color: 'CC0000' }) : wordParagraph(`OFFER PRICE ${formatMoney(pu)}*${it.quantity}`, { bold: true, color: 'CC0000', sa: 20 }) + wordParagraph(`=${formatMoney(total)} Rs`, { bold: true, color: 'CC0000' });
      const px = hp ? wordParagraph(`QTY-${it.quantity} ${it.unit}`, { bold: true, color: 'CC0000', sb: 80, sa: 20 }) + wordParagraph(`MRP-${formatMoney(mv)}`, { bold: true, color: 'CC0000', sa: 20 }) + off : '';
      const pi = itemImgs[ix], ps = getPhotoSize(q, it); let inn = sx + px;
      if (pi) {
        if (ps > 340) inn = `${sx}${px}<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="80" w:after="60"/></w:pPr>${wordDrawingXml(pi.rId, pi.docPrId, pi.w, pi.h)}</w:p>`;
        else { const iw = Math.min(5200, Math.max(2600, Math.round(ps * 14.5))), tw = 9000 - iw; inn = `${wordTable(`<w:tblW w:w="9000" w:type="dxa"/>${BORDER_NONE}`, [tw, iw], `<w:tr>${wordCell(tw, sx + px)}${wordCell(iw, `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${wordDrawingXml(pi.rId, pi.docPrId, pi.w, pi.h)}</w:p>`)}</w:tr>`)}<w:p/>`; }
      }
      return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wordCell(550, wordParagraph(String(it.sl_no), { bold: true, align: 'center' }))}${wordCell(9250, wordParagraph(it.product_name, { bold: true, size: 12.5 }) + (inn || '<w:p/>'))}</w:tr>`;
    }).join('');
    const ex = showTot && exA > 0 ? `<w:tr>${wordCell(9800, `${wordTable(`<w:tblW w:w="9400" w:type="dxa"/>${BORDER_NONE}`, [5000, 4400], `<w:tr>${wordCell(5000, wordParagraph('SHIPPING & ADDITIONAL CHARGES-', { bold: true }))}${wordCell(4400, wordParagraph(formatMoney(exA), { bold: true, align: 'right' }))}</w:tr>`)}<w:p/>`, '<w:gridSpan w:val="2"/>')}</w:tr>` : '';
    const tr = showTot ? `${ex}<w:tr>${wordCell(9800, `${wordTable(`<w:tblW w:w="9400" w:type="dxa"/>${BORDER_NONE}`, [5000, 4400], `<w:tr>${wordCell(5000, wordParagraph('TOTAL-', { bold: true, color: 'CC0000', size: 12 }))}${wordCell(4400, wordParagraph(formatMoney(q.grand_total), { bold: true, color: 'CC0000', size: 12, align: 'right' }))}</w:tr>`)}<w:p/>`, '<w:gridSpan w:val="2"/>')}</w:tr><w:tr>${wordCell(9800, wordParagraph(`AMOUNT IN WORD-${q.amount_in_words}`, { bold: true, color: 'CC0000' }), '<w:gridSpan w:val="2"/>')}</w:tr>` : '';
    const tbl = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_FULL}`, [550, 9250], rws + tr);
    const ftr = wordTable(`<w:tblW w:w="9800" w:type="dxa"/>${BORDER_NONE}`, [6200, 3600], `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wordCell(6200, wordParagraph('Terms & Condition-', { bold: true, underline: true, size: 12, sa: 80 }) + terms.map((l) => wordBullet(l, { bold: true, italic: true, li: 380, sa: 40 })).join(''), '<w:vAlign w:val="bottom"/>')}${wordCell(3600, stBox + wordParagraph(s.signatory_label || 'Proprietor', { bold: true, size: 10, font: 'Arial', align: 'center', sb: 20, sa: 0 }), '<w:vAlign w:val="bottom"/>')}</w:tr>`);
    const wy = whyL.length ? wordParagraph(`Why ${h.title}:`, { bold: true, underline: true }) + whyL.map((l) => wordBullet(l, { li: 540 })).join('') : '';
    body = hdrX + toR + wordParagraph(`Sub : ${q.subject}`, { bold: true, align: 'center', sb: 120, sa: 120 }) + wordParagraph('Dear Sir, Madam,', {}) + paras + wy + wordParagraph('Contd...', { bold: true, italic: true, align: 'right', sb: 120 }) + p1F + pb + tbl + spc + ftr;
  }

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="880" w:bottom="720" w:left="880"/></w:sectPr></w:body></w:document>`;
  const ctXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const dRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`;

  const blob = createDocxZipBlob([{ name: '[Content_Types].xml', data: ctXml }, { name: '_rels/.rels', data: rRels }, { name: 'word/document.xml', data: docXml }, { name: 'word/_rels/document.xml.rels', data: dRels }, ...media]);
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = `${(q.quotation_number || 'Quotation').replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('Word (.docx) downloaded');
}

function updateSettingsHeaderPreview() {
  const cfg = {
    title: byId('setCompanyName').value || 'Company', certification: byId('setCertification').value, tagline: byId('setTagline').value,
    gstin: byId('setGstin').value, phone: byId('setPhone').value, email: byId('setEmail').value, website: byId('setWebsite').value, address: byId('setAddress').value,
    title_color: byId('setHeaderTitleColor').value, info_color: byId('setHeaderInfoColor').value, title_size: byId('setHeaderTitleSize').value,
    align: byId('setHeaderAlign').value, font: byId('setHeaderFont').value, logo_data: byId('setLogoData').value, banner_data: byId('setBannerData').value,
    header_height: Number(byId('setPage1HeaderHeight').value) || 145
  };
  byId('settingsLiveHeaderPreview').innerHTML = renderLetterheadHtml(cfg);
  byId('settingsLiveFooterPreview').innerHTML = renderPage1FooterHtml(byId('setPage1FooterData').value, byId('setPage1FooterText').value, Number(byId('setPage1FooterHeight').value) || 95) || '<span style="color:var(--muted); font-size:12.5px;">No Page 1 footer set.</span>';
}

function populateSettingsForm() {
  const s = db.settings; refreshFormatSelects();
  byId('setDefaultFormat').value = normalizeFormat(s.default_format); byId('setAppName').value = s.app_name || 'QuotePro';
  byId('setSignatoryLabel').value = s.signatory_label || 'Proprietor'; byId('setProductPhotoSize').value = String(s.product_photo_size || 220);
  byId('setCompanyName').value = s.company_name || ''; byId('setCertification').value = s.certification || ''; byId('setTagline').value = s.tagline || '';
  byId('setGstin').value = s.gstin || ''; byId('setPhone').value = s.phone || ''; byId('setEmail').value = s.email || '';
  byId('setWebsite').value = s.website || ''; byId('setAddress').value = s.address || ''; byId('setBankDetails').value = s.bank_details || '';
  byId('setHeaderTitleColor').value = s.header_title_color || '#dc0000'; byId('setHeaderInfoColor').value = s.header_info_color || '#1e4e8c';
  byId('setHeaderTitleSize').value = s.header_title_size || 42; byId('setHeaderAlign').value = s.header_align || 'left';
  byId('setHeaderFont').value = s.header_font || "Georgia, 'Times New Roman', serif";
  byId('setDefaultCover').value = s.default_cover || ''; byId('setDefaultWhy').value = s.default_why || ''; byId('setDefaultTerms').value = s.default_terms || '';
  byId('setLogoData').value = s.logo_data || ''; byId('setBannerData').value = s.banner_data || ''; byId('setPage1HeaderHeight').value = s.page1_header_height || 145;
  byId('setStampData').value = s.stamp_data || ''; byId('setPage1FooterData').value = s.page1_footer_data || '';
  byId('setPage1FooterText').value = s.page1_footer_text || ''; byId('setPage1FooterHeight').value = s.page1_footer_height || 95;
  ['Logo', 'Banner', 'Stamp'].forEach((k) => { const v = s[`${k.toLowerCase()}_data`] || ''; byId(`preview${k}`).src = v; byId(`preview${k}`).style.display = v ? 'block' : 'none'; });
  byId('previewPage1Footer').src = s.page1_footer_data || ''; byId('previewPage1Footer').style.display = s.page1_footer_data ? 'block' : 'none';
  updateSettingsHeaderPreview();
}

async function saveSettings(e) {
  e.preventDefault();
  db.settings = {
    ...db.settings, default_format: byId('setDefaultFormat').value, app_name: byId('setAppName').value.trim() || 'QuotePro', app_sub: db.settings.app_sub || 'Business Quotation Suite',
    signatory_label: byId('setSignatoryLabel').value.trim() || 'Proprietor', product_photo_size: Number(byId('setProductPhotoSize').value) || 220,
    company_name: byId('setCompanyName').value.trim(), certification: byId('setCertification').value.trim(), tagline: byId('setTagline').value.trim(),
    gstin: byId('setGstin').value.trim(), phone: byId('setPhone').value.trim(), email: byId('setEmail').value.trim(), website: byId('setWebsite').value.trim(),
    address: byId('setAddress').value.trim(), bank_details: byId('setBankDetails').value.trim(),
    header_title_color: byId('setHeaderTitleColor').value, header_info_color: byId('setHeaderInfoColor').value, header_title_size: Number(byId('setHeaderTitleSize').value) || 42,
    header_align: byId('setHeaderAlign').value, header_font: byId('setHeaderFont').value,
    default_cover: byId('setDefaultCover').value, default_why: byId('setDefaultWhy').value, default_terms: byId('setDefaultTerms').value,
    logo_data: byId('setLogoData').value, banner_data: byId('setBannerData').value, page1_header_height: Number(byId('setPage1HeaderHeight').value) || 145,
    stamp_data: byId('setStampData').value, page1_footer_data: byId('setPage1FooterData').value, page1_footer_text: byId('setPage1FooterText').value.trim(), page1_footer_height: Number(byId('setPage1FooterHeight').value) || 95
  };
  await saveSettingsToCloud(db.settings); applyBrand(); showToast('Settings saved');
}

async function resetDemoData() {
  if (!confirm('Reset to sample data on all devices?')) return;
  db = createDefaultDatabase(); saveLocalDatabase(db);
  if (firestoreDb) {
    await saveSettingsToCloud(db.settings);
    for (const c of db.customers) await saveCustomerToCloud(c);
    for (const q of db.quotations) await saveQuotationToCloud(q);
  }
  applyBrand(); refreshFormatSelects(); populateSettingsForm(); showToast('Sample data restored');
}

// Application Bootstrap
applyBrand();
refreshFormatSelects();
renderDashboard();
startCloudSync();

window.addEventListener('resize', () => {
  if (byId('view-dashboard').classList.contains('active')) drawMonthlyChart();
  if (byId('view-preview').classList.contains('active')) scalePreview();
});

if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => {
    if (byId('view-dashboard').classList.contains('active')) drawMonthlyChart();
    if (byId('view-preview').classList.contains('active')) scalePreview();
  });
  if (byId('previewStage')) ro.observe(byId('previewStage'));
  if (byId('monthlyChart')?.parentElement) ro.observe(byId('monthlyChart').parentElement);
}
