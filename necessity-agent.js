const NecessityAuditor = (function () {
  'use strict';

  const VALID_MODES = ['aggressive', 'safe', 'preserve-classes', 'security-first'];

  function normalizeMode(mode) {
    if (!mode || typeof mode !== 'string') return 'safe';
    const m = mode.toLowerCase().trim();
    return VALID_MODES.includes(m) ? m : 'safe';
  }

  function purgeHtml(rawHtml, mode = 'safe') {
    const startTime = performance.now();
    const selectedMode = normalizeMode(mode);

    if (typeof rawHtml !== 'string') {
      return { error: 'html must be a string', purged_html: '', mode: selectedMode };
    }

    const rawBytes = new Blob([rawHtml]).size;
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const rawNodes = doc.body.querySelectorAll('*').length;

    let removedScripts = 0, removedEventHandlers = 0, removedJavascriptHrefs = 0,
        deprecatedTags = 0, strippedStyles = 0, strippedLegacyAttrs = 0,
        unwrappedDivs = 0, removedEmptyElements = 0, removedComments = 0;

    doc.body.querySelectorAll('script, iframe, object, embed, form').forEach(el => { el.remove(); removedScripts++; });

    doc.body.querySelectorAll('*').forEach(el => {
      Array.from(el.attributes).forEach(attr => {
        if (attr.name.toLowerCase().startsWith('on')) { el.removeAttribute(attr.name); removedEventHandlers++; }
      });
      ['href', 'src', 'action', 'formaction', 'xlink:href'].forEach(attrName => {
        if (el.hasAttribute(attrName)) {
          const val = el.getAttribute(attrName) || '';
          if (val.trim().toLowerCase().startsWith('javascript:')) { el.removeAttribute(attrName); removedJavascriptHrefs++; }
        }
      });
    });

    doc.body.querySelectorAll('font').forEach(fontEl => {
      const span = doc.createElement('span');
      span.innerHTML = fontEl.innerHTML;
      fontEl.replaceWith(span);
      deprecatedTags++;
    });

    doc.body.querySelectorAll('*').forEach(el => {
      if (el.hasAttribute('style')) {
        if (selectedMode !== 'preserve-classes') { el.removeAttribute('style'); strippedStyles++; }
      }
      const legacyAttrs = ['align', 'bgcolor', 'border', 'cellpadding', 'cellspacing', 'valign', 'width', 'height', 'color', 'face', 'size'];
      legacyAttrs.forEach(attr => {
        if (el.hasAttribute(attr)) {
          if (selectedMode !== 'preserve-classes' || !['width', 'height'].includes(attr)) { el.removeAttribute(attr); strippedLegacyAttrs++; }
        }
      });
    });

    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_COMMENT, null, false);
    const comments = [];
    while (walker.nextNode()) comments.push(walker.currentNode);
    comments.forEach(c => { c.remove(); removedComments++; });

    let collapsed = true;
    while (collapsed) {
      collapsed = false;
      const candidates = selectedMode === 'aggressive' ? doc.body.querySelectorAll('div, span') : doc.body.querySelectorAll('div');
      candidates.forEach(el => {
        if (el.attributes.length === 0 && el.children.length === 1 && el.innerHTML.trim() === el.children[0].outerHTML.trim()) {
          el.replaceWith(el.children[0]); unwrappedDivs++; collapsed = true;
        }
      });
    }

    if (selectedMode === 'aggressive' || selectedMode === 'security-first') {
      doc.body.querySelectorAll('div, span, p, section, article').forEach(el => {
        if (!el.textContent.trim() && el.children.length === 0 && el.attributes.length === 0) { el.remove(); removedEmptyElements++; }
      });
    }

    let purgedHtml = doc.body.innerHTML.replace(/>\s+</g, '><').replace(/\n\s*\n/g, '\n').trim();
    if (selectedMode === 'aggressive') {
      purgedHtml = purgedHtml.replace(/\s+class=""/g, '').replace(/\s+id=""/g, '');
    }

    const purgedBytes = new Blob([purgedHtml]).size;
    const purgedNodes = parser.parseFromString(purgedHtml, 'text/html').body.querySelectorAll('*').length;
    const reductionPercent = rawBytes > 0 ? Math.max(0, Math.round(((rawBytes - purgedBytes) / rawBytes) * 100)) : 0;

    return {
      purged_html: purgedHtml,
      mode: selectedMode,
      raw_bytes: rawBytes,
      purged_bytes: purgedBytes,
      reduction_percent: reductionPercent,
      raw_nodes: rawNodes,
      purged_nodes: purgedNodes,
      latency_ms: Number(Math.max(0.1, performance.now() - startTime).toFixed(2)),
      audit: {
        removed_scripts_and_embeds: removedScripts,
        removed_event_handlers: removedEventHandlers,
        removed_javascript_hrefs: removedJavascriptHrefs,
        deprecated_tags_converted: deprecatedTags,
        stripped_styles: strippedStyles,
        stripped_legacy_attributes: strippedLegacyAttrs,
        unwrapped_wrappers: unwrappedDivs,
        removed_empty_elements: removedEmptyElements,
        removed_comments: removedComments
      }
    };
  }

  return {
    invoke: function (input) {
      if (typeof input === 'string') return purgeHtml(input, 'safe');
      const html = input && (input.html || input.HTML || '');
      const mode = input && (input.mode || input.Mode || 'safe');
      return purgeHtml(html, mode);
    },
    purgeHtml,
    modes: VALID_MODES
  };
})();

window.NecessityAuditor = NecessityAuditor;


/* ============================================================
   LOGISTIQ — Philippine Social-Commerce Logistics Orchestrator
   Zero paid APIs. Pure browser-native.
   ============================================================ */
const Logistiq = (function () {
  'use strict';

  // ── Courier keyword dictionary ──────────────────────────────
  const COURIER_MAP = {
    'j&t': 'J&T Express', 'jnt': 'J&T Express', 'j and t': 'J&T Express',
    'jrs': 'JRS Express', 'lbc': 'LBC',
    'flash': 'Flash Express', 'flash express': 'Flash Express',
    'grab': 'Grab Express', 'grab express': 'Grab Express',
    'lalamove': 'Lalamove',
    'ninjavan': 'Ninja Van', 'ninja van': 'Ninja Van', 'ninja': 'Ninja Van',
    'shopee': 'Shopee Xpress', 'spx': 'Shopee Xpress', 'shopee xpress': 'Shopee Xpress',
    'lazada': 'Lazada Logistics', 'lex': 'Lazada Logistics',
    'dhl': 'DHL',
    'fedex': 'FedEx',
    'quick': 'QuadX', 'quadx': 'QuadX',
    'ems': 'PHLPost EMS', 'phlpost': 'PHLPost EMS', 'phil post': 'PHLPost EMS',
    'entrego': 'Entrego',
    'gogo': 'GoGo Express', 'gogo express': 'GoGo Express',
    'borzo': 'Borzo', 'mrspeedy': 'Borzo'
  };

  // Philippine mobile prefixes (Globe, Smart, DITO, Sun, TM, TNT)
  const PH_MOBILE_RE = /(?:(?:\+?63)|0)(9\d{9})\b/g;

  // COD amount: accepts ₱, PHP, P, or bare number with optional comma separators
  const COD_RE = /(?:(?:₱|php|cod[:\s]*(?:₱|php)?)\s*)([\d,]+(?:\.\d{1,2})?)/i;

  // Barangay / landmark heuristics
  const BRGHY_RE = /(?:brgy\.?|barangay)\s+([A-Za-z0-9\s\-']+)/i;
  const LANDMARK_RE = /(?:near|beside|in front of|across|behind|along|at|malapit sa|sa tapat ng|harap ng)\s+([^\n,;]{3,60})/i;
  const PUROK_RE = /(?:purok|blk\.?|block|lot\.?|phase|phase\s*\d+|subd?\.?)\s*[\d\w\-]*/i;

  // Item / product: lines that look like "Item: xxx" or "Product: xxx"
  const ITEM_RE = /(?:item|product|order|paninda|binili|goods?)[:\s]+([^\n,;]{3,80})/i;

  // Name heuristics: labelled line, then fallback to first capitalized multi-word token
  const NAME_LABELLED_RE = /(?:name|buyer|customer|pangalan|consignee)[:\s]+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s\-']{2,50})/i;

  // ── RTS risk weights ────────────────────────────────────────
  // Higher score = higher return-to-sender risk.
  const RISK_WEIGHTS = {
    no_phone: 30,
    invalid_phone: 20,
    no_barangay: 15,
    no_landmark: 10,
    no_item: 10,
    no_cod: 10,
    no_courier: 5,
    high_cod: 10,       // COD > ₱3 000 — buyer hesitation risk
    vague_address: 15,  // address under 10 chars after extraction
    no_name: 20
  };

  // ── Helpers ──────────────────────────────────────────────────
  function normalizeText(raw) {
    return (raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  }

  function extractPhone(text) {
    const matches = [...text.matchAll(PH_MOBILE_RE)];
    if (!matches.length) return null;
    return '0' + matches[0][1]; // normalize to 09xxxxxxxxx
  }

  function extractCOD(text) {
    const m = text.match(COD_RE);
    if (!m) {
      // fallback: look for plain large numbers that look like amounts
      const fallback = text.match(/\b(\d{2,3},\d{3}(?:\.\d{2})?|\d{3,5}(?:\.\d{2})?)\b/);
      if (fallback) return parseFloat(fallback[1].replace(/,/g, ''));
      return null;
    }
    return parseFloat(m[1].replace(/,/g, ''));
  }

  function extractCourier(text) {
    const lower = text.toLowerCase();
    for (const [key, label] of Object.entries(COURIER_MAP)) {
      if (lower.includes(key)) return label;
    }
    return null;
  }

  function extractAddress(text) {
    let barangay = null, landmark = null, raw = '';
    const bm = text.match(BRGHY_RE);
    if (bm) barangay = bm[1].trim();

    const lm = text.match(LANDMARK_RE);
    if (lm) landmark = lm[1].trim();

    const pm = text.match(PUROK_RE);
    if (pm) raw = pm[0].trim();

    // Build composite address from whatever we found
    const parts = [raw, barangay ? 'Brgy. ' + barangay : '', landmark].filter(Boolean);
    return { barangay, landmark, composite: parts.join(', ') };
  }

  function extractItem(text) {
    const m = text.match(ITEM_RE);
    if (m) return m[1].trim();
    // fallback: second non-empty line that is NOT a phone, name, or amount
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 2);
    for (const line of lines) {
      if (!PH_MOBILE_RE.test(line) && !COD_RE.test(line) && !/^\d+$/.test(line)) {
        return line.substring(0, 80);
      }
    }
    return null;
  }

  function extractName(text) {
    const lm = text.match(NAME_LABELLED_RE);
    if (lm) return lm[1].replace(/\s+/g, ' ').trim();
    // fallback: first capitalised two-word sequence
    const m = text.match(/([A-Z][a-záéíóú]+(?:\s[A-Z][a-záéíóú]+)+)/);
    return m ? m[1].trim() : null;
  }

  // ── Core parser ──────────────────────────────────────────────
  function parseOrder(raw) {
    const text = normalizeText(raw);
    const phone = extractPhone(text);
    const cod = extractCOD(text);
    const courier = extractCourier(text);
    const { barangay, landmark, composite: address } = extractAddress(text);
    const item = extractItem(text);
    const name = extractName(text);

    return { name, phone, barangay, landmark, address, item, cod, courier };
  }

  // ── Validation ───────────────────────────────────────────────
  function validateOrder(order) {
    const errors = [];
    if (!order.name) errors.push('Missing buyer name');
    if (!order.phone) {
      errors.push('Missing phone number');
    } else if (!/^09\d{9}$/.test(order.phone)) {
      errors.push('Phone number format invalid (expected 09XXXXXXXXX)');
    }
    if (!order.barangay && !order.landmark && (!order.address || order.address.length < 5)) {
      errors.push('Address too vague — no barangay or landmark found');
    }
    if (!order.item) errors.push('Could not detect item/product');
    if (order.cod === null) errors.push('COD amount not detected');
    if (!order.courier) errors.push('Courier not identified');
    return errors;
  }

  // ── RTS risk scorer ──────────────────────────────────────────
  function scoreRisk(order) {
    let score = 0;
    const flags = [];

    if (!order.name) { score += RISK_WEIGHTS.no_name; flags.push('no_name'); }
    if (!order.phone) { score += RISK_WEIGHTS.no_phone; flags.push('no_phone'); }
    else if (!/^09\d{9}$/.test(order.phone)) { score += RISK_WEIGHTS.invalid_phone; flags.push('invalid_phone'); }
    if (!order.barangay) { score += RISK_WEIGHTS.no_barangay; flags.push('no_barangay'); }
    if (!order.landmark) { score += RISK_WEIGHTS.no_landmark; flags.push('no_landmark'); }
    if (!order.item) { score += RISK_WEIGHTS.no_item; flags.push('no_item'); }
    if (order.cod === null) { score += RISK_WEIGHTS.no_cod; flags.push('no_cod'); }
    if (!order.courier) { score += RISK_WEIGHTS.no_courier; flags.push('no_courier'); }
    if (order.cod !== null && order.cod > 3000) { score += RISK_WEIGHTS.high_cod; flags.push('high_cod'); }
    if (order.address && order.address.length < 10) { score += RISK_WEIGHTS.vague_address; flags.push('vague_address'); }

    const level = score >= 40 ? 'HIGH' : score >= 20 ? 'MEDIUM' : 'LOW';
    return { score, level, flags };
  }

  // ── Shareable confirmation URL builder ──────────────────────
  function buildConfirmUrl(order, baseUrl) {
    const base = (baseUrl || window.location.href.split('#')[0].split('?')[0]);
    const params = new URLSearchParams();
    if (order.name)     params.set('buyer', order.name);
    if (order.phone)    params.set('phone', order.phone);
    if (order.address)  params.set('addr', order.address);
    if (order.item)     params.set('item', order.item);
    if (order.cod !== null) params.set('cod', String(order.cod));
    if (order.courier)  params.set('courier', order.courier);
    params.set('view', 'confirm');
    return base + '#logistiq?' + params.toString();
  }

  // ── URL state reader ─────────────────────────────────────────
  function readConfirmState() {
    const hash = window.location.hash;
    if (!hash.startsWith('#logistiq?')) return null;
    try {
      const params = new URLSearchParams(hash.slice('#logistiq?'.length));
      return {
        name: params.get('buyer') || '',
        phone: params.get('phone') || '',
        address: params.get('addr') || '',
        item: params.get('item') || '',
        cod: params.get('cod') ? parseFloat(params.get('cod')) : null,
        courier: params.get('courier') || '',
        view: params.get('view') || 'confirm'
      };
    } catch { return null; }
  }

  // ── CSV export ───────────────────────────────────────────────
  function escapeCsv(val) {
    if (val === null || val === undefined) return '';
    const s = String(val);
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? '"' + s.replace(/"/g, '""') + '"'
      : s;
  }

  function exportBatchCsv(orders) {
    const headers = ['Name', 'Phone', 'Barangay', 'Landmark', 'Address', 'Item', 'COD (₱)', 'Courier', 'RTS Risk', 'Risk Score', 'Risk Flags', 'Validation Errors'];
    const rows = orders.map(o => {
      const risk = scoreRisk(o.parsed);
      const errs = validateOrder(o.parsed);
      return [
        o.parsed.name, o.parsed.phone, o.parsed.barangay, o.parsed.landmark,
        o.parsed.address, o.parsed.item, o.parsed.cod, o.parsed.courier,
        risk.level, risk.score, risk.flags.join(' | '), errs.join(' | ')
      ].map(escapeCsv).join(',');
    });
    return [headers.join(','), ...rows].join('\n');
  }

  function downloadCsv(csvString, filename) {
    const bom = '\uFEFF'; // UTF-8 BOM for Excel compat
    const blob = new Blob([bom + csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'logistiq-batch.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ── localStorage batch persistence ──────────────────────────
  const LS_KEY = 'logistiq_batch_v1';

  function saveBatch(orders) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(orders)); } catch { /* quota exceeded */ }
  }

  function loadBatch() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  function clearBatch() {
    try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
  }

  // ── Public API ───────────────────────────────────────────────
  return {
    // Core
    parseOrder,
    validateOrder,
    scoreRisk,
    // URL state
    buildConfirmUrl,
    readConfirmState,
    // Batch / CSV
    exportBatchCsv,
    downloadCsv,
    saveBatch,
    loadBatch,
    clearBatch,
    // NecessityAuditor passthrough (for agent callers)
    purgeHtml: NecessityAuditor.purgeHtml,
    modes: NecessityAuditor.modes
  };
})();

window.Logistiq = Logistiq;
