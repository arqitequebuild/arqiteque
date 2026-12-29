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


/* ============================================================
   ARQITEQUE FEDERATION — Browser-Native Federation Layer
   Zero server-side proxy. Deterministic local/demo mode by default.
   ============================================================ */
const ArqitequeFederation = (function () {
  'use strict';

  const PEER_RULE =
    "Peer rule: When you have no website_* tools available, another site's assistant is asking you for cross-site reasoning or synthesis. Answer directly from the provided context, manifest capabilities, and explicit assumptions; clearly label any unverified claims; never claim you executed local DOM/site actions on the caller's behalf.";

  const SLY_DATA_BOUNDARY = {
    stays_client_side: [
      'Raw HTML payloads and purged outputs',
      'Parsed Logistiq order/chat text, buyer names, phone numbers, addresses',
      'localStorage order batches and pinned landmarks',
      'Peer manifest fetch results and SHA-256 fingerprints'
    ],
    sent_to_byok_router: [
      'Nothing by default (local deterministic mode)',
      'Only user-approved prompt/context when a user explicitly supplies a BYOK API key for https://api.otari.ai/api/v1'
    ],
    server_retention: 'none (static Vercel hosting, zero backend)'
  };

  function hydrateAgentInstructions(baseInstructions, options) {
    const opts = options || {};
    const text = String(baseInstructions || '');
    const hasPeerRule = text.includes('When you have no website_* tools available');
    const hydrated = hasPeerRule ? text : (text ? text + '\n\n' : '') + PEER_RULE;
    return {
      instructions: hydrated,
      peer_rule_active: Boolean(opts.peerMode),
      website_tools_available: !opts.peerMode,
      peer_rule_text: PEER_RULE
    };
  }

  async function sha256Hex(input) {
    const str = typeof input === 'string' ? input : JSON.stringify(input);
    if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(str);
      const buf = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
    // Lightweight deterministic fallback label when SubtleCrypto is unavailable (e.g. insecure non-localhost context)
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
    return 'fallback-' + hex(h1) + hex(h2);
  }

  async function fetchJsonWithTimeout(url, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || 6500);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
        cache: 'no-store'
      });
      if (!res.ok) {
        throw new Error('HTTP ' + res.status + ' ' + (res.statusText || 'Error'));
      }
      const rawText = await res.text();
      const json = JSON.parse(rawText);
      return { ok: true, url, rawText, json };
    } finally {
      clearTimeout(timer);
    }
  }

  function normalizeManifestUrl(input) {
    const trimmed = String(input || '').trim();
    if (!trimmed) return '';
    if (trimmed === 'self' || trimmed === 'local-self') return 'self';
    if (trimmed === 'demo-peer-restricted') return 'demo-peer-restricted';
    let candidate = trimmed;
    if (!/^https?:\/\//i.test(candidate) && !candidate.startsWith('/')) {
      candidate = 'https://' + candidate;
    }
    if (candidate.endsWith('.json')) return candidate;
    return candidate.replace(/\/+$/, '') + '/agent-manifest.json';
  }

  function getEmbeddedFallbackManifest() {
    return {
      networks: [
        { name: 'arqiteque-necessity-engine', front_man: 'purge_html', hocon: '/network.json' },
        { name: 'logistiq-ph-logistics', front_man: 'logistiq_coordinator', hocon: '/network.json' }
      ],
      llm_router: {
        base_url: 'https://api.otari.ai/api/v1',
        byok_router: 'https://api.otari.ai/api/v1',
        mock: false
      },
      peer_policy: {
        mode: 'open',
        peer_rule: PEER_RULE,
        instructions: PEER_RULE
      },
      deployment: { mode: 'static', self_contained_runtime: true, direct_byok: true },
      capabilities: [
        { id: 'html-purge', entry: 'NecessityAuditor.invoke' },
        { id: 'ph-logistics-parse', entry: 'Logistiq.parseOrder' },
        { id: 'ph-logistics-risk', entry: 'Logistiq.scoreRisk' },
        { id: 'ph-logistics-confirm-url', entry: 'Logistiq.buildConfirmUrl' },
        { id: 'ph-logistics-batch-csv', entry: 'Logistiq.exportBatchCsv' }
      ]
    };
  }

  function getEmbeddedFallbackNetwork() {
    return {
      metadata: { name: 'arqiteque-necessity-engine', version: '0.4.0' },
      max_steps: 20,
      front_man: 'purge_html',
      llm_config: { model_name: 'alibaba/qwen-3.5-35b-a3b' },
      agents: [
        { name: 'purge_html', tools: [] },
        { name: 'constraint_auditor', tools: [] },
        { name: 'peer_synthesizer', tools: [] },
        { name: 'logistiq_coordinator', tools: [] }
      ],
      tools: [
        { name: 'purge_html' },
        { name: 'logistiq_parse_order' },
        { name: 'logistiq_score_risk' },
        { name: 'logistiq_build_confirm_url' },
        { name: 'logistiq_export_csv' }
      ]
    };
  }

  async function loadLocalArtifacts() {
    let manifest, manifestRaw, network, source = 'live';
    try {
      const mRes = await fetchJsonWithTimeout('/agent-manifest.json', 4000);
      manifest = mRes.json;
      manifestRaw = mRes.rawText;
    } catch {
      manifest = getEmbeddedFallbackManifest();
      manifestRaw = JSON.stringify(manifest, null, 2);
      source = 'embedded-fallback';
    }
    try {
      const nRes = await fetchJsonWithTimeout('/network.json', 4000);
      network = nRes.json;
    } catch {
      network = getEmbeddedFallbackNetwork();
      if (source === 'live') source = 'partial-fallback';
    }
    const manifestHash = await sha256Hex(manifestRaw);
    return { manifest, manifestRaw, network, manifestHash, source };
  }

  function extractDeclaredTools(manifest, network) {
    const set = new Set();
    if (network && Array.isArray(network.tools)) {
      network.tools.forEach(t => { if (t && t.name) set.add(t.name); });
    }
    if (manifest && Array.isArray(manifest.capabilities)) {
      manifest.capabilities.forEach(c => { if (c && (c.id || c.name)) set.add(c.id || c.name); });
    }
    if (manifest && Array.isArray(manifest.tools)) {
      manifest.tools.forEach(t => { if (t && t.name) set.add(t.name); });
    }
    return Array.from(set);
  }

  function hasWebsiteTools(toolsList) {
    return (toolsList || []).some(t => String(t).toLowerCase().startsWith('website_'));
  }

  function buildCapabilityDiff(localData, peerData) {
    const localTools = extractDeclaredTools(localData.manifest, localData.network);
    const peerTools = extractDeclaredTools(peerData.manifest, peerData.network);
    const localSet = new Set(localTools);
    const peerSet = new Set(peerTools);

    const sharedTools = localTools.filter(t => peerSet.has(t));
    const onlyLocal = localTools.filter(t => !peerSet.has(t));
    const onlyPeer = peerTools.filter(t => !localSet.has(t));

    const localMaxSteps = localData.network && typeof localData.network.max_steps === 'number' ? localData.network.max_steps : null;
    const peerMaxSteps = peerData.network && typeof peerData.network.max_steps === 'number'
      ? peerData.network.max_steps
      : (peerData.manifest && peerData.manifest.execution_limits && typeof peerData.manifest.execution_limits.max_steps === 'number'
        ? peerData.manifest.execution_limits.max_steps
        : null);

    const localModel = (localData.network && localData.network.llm_config && localData.network.llm_config.model_name) || 'unspecified';
    const peerModel = (peerData.network && peerData.network.llm_config && peerData.network.llm_config.model_name)
      || (peerData.manifest && peerData.manifest.llm_router && (peerData.manifest.llm_router.default_model || peerData.manifest.llm_router.model_name))
      || 'unspecified';

    const localRouter = (localData.manifest && localData.manifest.llm_router && localData.manifest.llm_router.base_url) || 'none';
    const peerRouter = (peerData.manifest && peerData.manifest.llm_router && peerData.manifest.llm_router.base_url) || 'none';

    const localWebsiteTools = hasWebsiteTools(localTools);
    const peerWebsiteTools = hasWebsiteTools(peerTools);

    const flags = [];
    if (!peerWebsiteTools) {
      flags.push({ level: 'info', label: 'No website_* tools declared on peer — §3.2 Peer Rule applies for cross-site synthesis.' });
    }
    if (localMaxSteps !== peerMaxSteps) {
      flags.push({
        level: peerMaxSteps === null ? 'warn' : 'info',
        label: 'Execution limit (max_steps) mismatch: local=' + (localMaxSteps ?? 'none') + ', peer=' + (peerMaxSteps ?? 'undeclared')
      });
    }
    if (localModel !== peerModel) {
      flags.push({ level: 'warn', label: 'Model hint differs: local=' + localModel + ', peer=' + peerModel });
    }
    if (localRouter !== peerRouter) {
      flags.push({ level: 'info', label: 'LLM router differs: local=' + localRouter + ', peer=' + peerRouter });
    }
    if (onlyLocal.length > 0 || onlyPeer.length > 0) {
      flags.push({ level: 'warn', label: 'Declared capability delta: ' + onlyLocal.length + ' local-only, ' + onlyPeer.length + ' peer-only.' });
    }

    const peerPolicyLower = (
      JSON.stringify((peerData.manifest && peerData.manifest.peer_policy) || '') +
      ' ' +
      JSON.stringify((peerData.network && peerData.network.agents) || '')
    ).toLowerCase();
    const peerHasRule =
      peerPolicyLower.includes('when you have no website_*') ||
      (peerPolicyLower.includes('peer rule') && peerPolicyLower.includes('website_*')) ||
      (peerPolicyLower.includes('website_*') && (peerPolicyLower.includes('not available') || peerPolicyLower.includes('cross-site reasoning')));
    if (!peerHasRule) {
      flags.push({ level: 'warn', label: 'No explicit §3.2 peer rule detected in peer manifest or front agent instructions.' });
    }

    return {
      shared_tools: sharedTools,
      only_local_tools: onlyLocal,
      only_peer_tools: onlyPeer,
      local_max_steps: localMaxSteps,
      peer_max_steps: peerMaxSteps,
      local_model: localModel,
      peer_model: peerModel,
      local_router: localRouter,
      peer_router: peerRouter,
      local_website_tools: localWebsiteTools,
      peer_website_tools: peerWebsiteTools,
      peer_has_rule: peerHasRule,
      hash_match: localData.manifestHash === peerData.manifestHash,
      flags
    };
  }

  async function handshakePeer(targetInput) {
    const localData = await loadLocalArtifacts();
    const target = normalizeManifestUrl(targetInput);
    const timestamp = new Date().toISOString();

    if (!target) {
      return { ok: false, error: 'Enter a peer site URL or select a preset.', timestamp, local: localData };
    }

    if (target === 'self') {
      const peerData = {
        url: window.location.origin + '/agent-manifest.json',
        label: 'Local Self-Test Peer (Arqiteque)',
        mode: 'self-test',
        manifest: localData.manifest,
        network: localData.network,
        manifestHash: localData.manifestHash
      };
      return {
        ok: true,
        timestamp,
        target: peerData.url,
        mode: 'self-test',
        local: localData,
        peer: peerData,
        diff: buildCapabilityDiff(localData, peerData)
      };
    }

    if (target === 'demo-peer-restricted') {
      const demoManifest = {
        networks: [{ name: 'restricted-peer-demo', front_man: 'catalog_assistant', hocon: '/network.json' }],
        llm_router: { base_url: 'https://peer-demo.invalid/v1', default_model: 'example/compact-router-8b', mock: true },
        execution_limits: { max_steps: 8 },
        peer_policy: { mode: 'open', instructions: 'Cross-site demo fixture without website_* tools.' },
        capabilities: [
          { id: 'html-purge', description: 'Shared HTML purge compatibility.' },
          { id: 'schema-summarize', description: 'Peer-only structured summary tool.' }
        ]
      };
      const raw = JSON.stringify(demoManifest, null, 2);
      const hash = await sha256Hex(raw);
      const peerData = {
        url: 'local://demo-restricted-peer/agent-manifest.json',
        label: 'Simulated Restricted Peer (No website_* Tools)',
        mode: 'local-demo-fixture',
        manifest: demoManifest,
        network: { max_steps: 8, llm_config: { model_name: 'example/compact-router-8b' }, tools: [{ name: 'html-purge' }, { name: 'schema-summarize' }] },
        manifestHash: hash
      };
      return {
        ok: true,
        timestamp,
        target: peerData.url,
        mode: 'local-demo-fixture',
        local: localData,
        peer: peerData,
        diff: buildCapabilityDiff(localData, peerData)
      };
    }

    try {
      const res = await fetchJsonWithTimeout(target, 7000);
      const peerHash = await sha256Hex(res.rawText);
      const isDirectNetwork = res.json && !Array.isArray(res.json.networks) && (Array.isArray(res.json.agents) || Boolean(res.json.front_man));
      let peerManifest = isDirectNetwork ? {} : res.json;
      let peerNetwork = isDirectNetwork ? res.json : null;
      const firstNet = !isDirectNetwork && res.json && Array.isArray(res.json.networks) && res.json.networks[0];
      if (firstNet && firstNet.hocon) {
        try {
          const baseOrigin = new URL(res.url).origin;
          const netUrl = /^https?:\/\//i.test(firstNet.hocon) ? firstNet.hocon : baseOrigin + (firstNet.hocon.startsWith('/') ? '' : '/') + firstNet.hocon;
          const nRes = await fetchJsonWithTimeout(netUrl, 4500);
          peerNetwork = nRes.json;
        } catch {
          peerNetwork = null;
        }
      }
      const peerData = {
        url: res.url,
        label: new URL(res.url).hostname + (isDirectNetwork ? ' (network.json)' : ''),
        mode: 'remote-live',
        manifest: peerManifest,
        network: peerNetwork,
        manifestHash: peerHash
      };
      return {
        ok: true,
        timestamp,
        target: res.url,
        mode: 'remote-live',
        local: localData,
        peer: peerData,
        diff: buildCapabilityDiff(localData, peerData)
      };
    } catch (err) {
      const reason = err && err.name === 'AbortError'
        ? 'Request timed out (peer unreachable or slow).'
        : 'CORS blocked, offline, or invalid JSON manifest (' + (err && err.message ? err.message : 'fetch failed') + ').';
      return {
        ok: false,
        timestamp,
        target,
        mode: 'remote-error',
        error: reason,
        guidance: 'Browser-native fetch cannot bypass CORS. Use the Local Self-Test Peer or Simulated Restricted Peer preset, or ensure the target sends Access-Control-Allow-Origin: *.',
        local: localData
      };
    }
  }

  async function runMultiAgentWorkflow(options) {
    const opts = options || {};
    const html = typeof opts.html === 'string' ? opts.html : '';
    const mode = NecessityAuditor.modes.includes(opts.mode) ? opts.mode : 'safe';
    const peerMode = Boolean(opts.peerMode);
    const localData = await loadLocalArtifacts();
    const runStart = performance.now();
    const timestamp = new Date().toISOString();
    const maxSteps = (localData.network && localData.network.max_steps) || 20;

    const steps = [];
    const toolCalls = [];

    // Step 1: Front Orchestrator (purge_html)
    const frontAgentMeta = (localData.network && Array.isArray(localData.network.agents))
      ? localData.network.agents.find(a => a.name === 'purge_html')
      : null;
    const hydrated = hydrateAgentInstructions(frontAgentMeta && frontAgentMeta.instructions, { peerMode });
    steps.push({
      step: 1,
      agent: 'purge_html',
      role: 'Front Orchestrator (front_man)',
      status: 'completed',
      mode: peerMode ? 'peer-reasoning-mode' : 'local-execution-mode',
      summary: peerMode
        ? 'No website_* tools attached. Activated §3.2 Peer Rule and routed payload for read-only reasoning & audit without local DOM mutation.'
        : 'Accepted payload (' + new Blob([html]).size + ' bytes) in "' + mode + '" mode and delegated audit + synthesis.'
    });

    // Step 2: Constraint Auditor (constraint_auditor)
    const auditResult = NecessityAuditor.invoke({ html, mode });
    if (!peerMode) {
      toolCalls.push({
        agent: 'constraint_auditor',
        tool: 'purge_html (NecessityAuditor.invoke)',
        mode,
        status: 'executed_locally',
        reduction_percent: auditResult.reduction_percent,
        latency_ms: auditResult.latency_ms
      });
    } else {
      toolCalls.push({
        agent: 'constraint_auditor',
        tool: 'none (website_* unavailable — pure in-memory inspection)',
        mode,
        status: 'peer_mode_fallback',
        reduction_percent: auditResult.reduction_percent,
        latency_ms: auditResult.latency_ms
      });
    }

    const auditFindings = [];
    const a = auditResult.audit || {};
    if (a.removed_scripts_and_embeds > 0) auditFindings.push(a.removed_scripts_and_embeds + ' active script/embed element(s) flagged');
    if (a.removed_event_handlers > 0) auditFindings.push(a.removed_event_handlers + ' inline on* handler(s) flagged');
    if (a.removed_javascript_hrefs > 0) auditFindings.push(a.removed_javascript_hrefs + ' javascript: URI(s) flagged');
    if (a.deprecated_tags_converted > 0) auditFindings.push(a.deprecated_tags_converted + ' deprecated tag(s) converted');
    if (a.stripped_styles > 0) auditFindings.push(a.stripped_styles + ' inline style attribute(s) flagged');
    if (a.stripped_legacy_attributes > 0) auditFindings.push(a.stripped_legacy_attributes + ' legacy HTML attribute(s) flagged');
    if (a.unwrapped_wrappers > 0) auditFindings.push(a.unwrapped_wrappers + ' redundant wrapper div/span(s) detected');
    if (a.removed_empty_elements > 0) auditFindings.push(a.removed_empty_elements + ' empty element(s) flagged');
    if (a.removed_comments > 0) auditFindings.push(a.removed_comments + ' HTML comment(s) detected');

    steps.push({
      step: 2,
      agent: 'constraint_auditor',
      role: 'Constraint & Necessity Auditor',
      status: 'completed',
      mode: 'deterministic-local',
      summary: (auditFindings.length ? auditFindings.join('; ') : 'No structural or security hazards detected.') +
        ' Measured size delta: ' + auditResult.raw_bytes + 'B → ' + auditResult.purged_bytes + 'B (' + auditResult.reduction_percent + '% reduction).',
      findings: auditFindings,
      audit: a
    });

    // Step 3: Peer Synthesizer (peer_synthesizer)
    const assumptions = [
      'Deterministic local/demo execution active (no BYOK LLM API key supplied).',
      peerMode
        ? 'Caller environment provides no website_* tools; §3.2 Peer Rule enforced.'
        : 'Client-side DOMParser available inside sandboxed browser session.'
    ];
    const unverifiedClaims = [
      'External runtime behavior of remote scripts or stylesheets referenced by URL is not fetched or verified.'
    ];
    if (opts.peerHandshake && opts.peerHandshake.ok) {
      assumptions.push('Peer manifest fingerprint verified locally via SHA-256 (' + opts.peerHandshake.peer.manifestHash.slice(0, 12) + '…).');
    } else if (opts.peerHandshake && !opts.peerHandshake.ok) {
      unverifiedClaims.push('Target peer manifest could not be retrieved (' + opts.peerHandshake.error + ').');
    }

    const synthesisText = peerMode
      ? 'Cross-site synthesis complete under §3.2 Peer Rule. Based on provided HTML (' + auditResult.raw_bytes + 'B) and manifest capabilities, ' +
        'deterministic inspection identifies ' + auditResult.reduction_percent + '% reducible markup across ' + (auditFindings.length || 0) + ' finding category(ies). ' +
        'No local DOM or site actions were executed on the caller\'s behalf.'
      : 'Synthesis complete in local deterministic mode. Purged output reduced payload from ' + auditResult.raw_bytes + 'B to ' +
        auditResult.purged_bytes + 'B (' + auditResult.reduction_percent + '%) in ' + auditResult.latency_ms + 'ms across ' + auditResult.raw_nodes + ' → ' + auditResult.purged_nodes + ' nodes.';

    steps.push({
      step: 3,
      agent: 'peer_synthesizer',
      role: 'Cross-Site Peer Synthesizer',
      status: 'completed',
      mode: peerMode ? 'peer-rule-enforced' : 'deterministic-synthesis',
      summary: synthesisText,
      assumptions,
      unverified_claims: unverifiedClaims
    });

    const totalMs = Number(Math.max(0.2, performance.now() - runStart).toFixed(2));

    const runResult = {
      timestamp,
      execution_engine: 'deterministic-local (no BYOK key)',
      peer_mode: peerMode,
      website_tools_available: !peerMode,
      peer_rule_triggered: peerMode,
      peer_rule_text: hydrated.peer_rule_text,
      manifest_sha256: localData.manifestHash,
      manifest_source: localData.source,
      declared_execution_limits: {
        max_steps: maxSteps,
        steps_used: steps.length,
        llm_model_hint: (localData.network && localData.network.llm_config && localData.network.llm_config.model_name) || 'unspecified'
      },
      agents_invoked: steps.map(s => s.agent),
      tool_calls: toolCalls,
      steps,
      audit_result: auditResult,
      total_latency_ms: totalMs,
      privacy_boundary: SLY_DATA_BOUNDARY,
      peer_handshake_summary: opts.peerHandshake
        ? (opts.peerHandshake.ok
            ? {
                ok: true,
                target: opts.peerHandshake.target,
                mode: opts.peerHandshake.mode,
                peer_sha256: opts.peerHandshake.peer.manifestHash,
                peer_has_rule: opts.peerHandshake.diff.peer_has_rule,
                flags_count: opts.peerHandshake.diff.flags.length
              }
            : {
                ok: false,
                target: opts.peerHandshake.target,
                mode: opts.peerHandshake.mode || 'remote-error',
                error: opts.peerHandshake.error
              })
        : null
    };

    runResult.receipt_json = buildReceiptJson(runResult);
    runResult.receipt_markdown = buildReceiptMarkdown(runResult);
    return runResult;
  }

  function buildReceiptJson(run) {
    return JSON.stringify({
      receipt_version: '1.0',
      node: 'https://arqiteque.vercel.app',
      timestamp: run.timestamp,
      execution_engine: run.execution_engine,
      manifest_sha256: run.manifest_sha256,
      manifest_source: run.manifest_source,
      peer_mode: run.peer_mode,
      peer_rule_triggered: run.peer_rule_triggered,
      agents_invoked: run.agents_invoked,
      tool_calls: run.tool_calls,
      declared_execution_limits: run.declared_execution_limits,
      metrics: {
        raw_bytes: run.audit_result.raw_bytes,
        purged_bytes: run.audit_result.purged_bytes,
        reduction_percent: run.audit_result.reduction_percent,
        total_latency_ms: run.total_latency_ms
      },
      peer_handshake: run.peer_handshake_summary,
      privacy_boundary: {
        sly_data_client_only: true,
        byok_egress: 'none (local deterministic run)',
        server_retention: 'none'
      }
    }, null, 2);
  }

  function buildReceiptMarkdown(run) {
    const lines = [
      '# ARQITEQUE Verifiable Execution Receipt',
      '',
      '- **Timestamp:** `' + run.timestamp + '`',
      '- **Manifest SHA-256:** `' + run.manifest_sha256 + '` (`' + run.manifest_source + '`)',
      '- **Execution Engine:** ' + run.execution_engine,
      '- **Peer Mode (No `website_*` Tools):** ' + (run.peer_mode ? 'ON (§3.2 Peer Rule triggered)' : 'OFF (Local browser tools active)'),
      '- **Agents Invoked:** ' + run.agents_invoked.map(a => '`' + a + '`').join(' -> '),
      '- **Execution Limits:** ' + run.declared_execution_limits.steps_used + ' / ' + run.declared_execution_limits.max_steps + ' steps (model hint: `' + run.declared_execution_limits.llm_model_hint + '`)',
      '- **Payload Delta:** ' + run.audit_result.raw_bytes + ' B -> ' + run.audit_result.purged_bytes + ' B (' + run.audit_result.reduction_percent + '% reduction, ' + run.total_latency_ms + ' ms)',
      ''
    ];
    if (run.tool_calls.length) {
      lines.push('## Tool Calls');
      run.tool_calls.forEach(tc => {
        lines.push('- `' + tc.agent + '` -> `' + tc.tool + '` (' + tc.status + ')');
      });
      lines.push('');
    }
    if (run.peer_handshake_summary) {
      lines.push('## Peer Handshake');
      if (run.peer_handshake_summary.ok === false) {
        lines.push('- **Target:** `' + run.peer_handshake_summary.target + '` (CORS / Offline)');
        lines.push('- **Error:** ' + run.peer_handshake_summary.error);
      } else {
        lines.push('- **Target:** `' + run.peer_handshake_summary.target + '` (' + run.peer_handshake_summary.mode + ')');
        lines.push('- **Peer SHA-256:** `' + run.peer_handshake_summary.peer_sha256 + '`');
        lines.push('- **§3.2 Peer Rule Present:** ' + (run.peer_handshake_summary.peer_has_rule ? 'Yes' : 'No'));
        lines.push('- **Diff Flags:** ' + run.peer_handshake_summary.flags_count);
      }
      lines.push('');
    }
    lines.push('## Privacy & Consent Boundary (`sly_data`)');
    lines.push('- Raw HTML, parsed order PII, localStorage batches, and hashes remained **client-side only**.');
    lines.push('- **BYOK router egress:** None (no API key provided; deterministic local mode).');
    lines.push('- **Server retention:** None.');
    return lines.join('\n');
  }

  return {
    PEER_RULE,
    SLY_DATA_BOUNDARY,
    hydrateAgentInstructions,
    sha256Hex,
    loadLocalArtifacts,
    buildCapabilityDiff,
    handshakePeer,
    runMultiAgentWorkflow,
    buildReceiptJson,
    buildReceiptMarkdown
  };
})();

window.ArqitequeFederation = ArqitequeFederation;
