# ARQITEQUE

**Autonomous Web Engineering · Open Agentic Web · Philippine Social-Commerce Logistics**

Live: [arqiteque.vercel.app](https://arqiteque.vercel.app)

---

## What's in this repo

| File | Purpose |
|---|---|
| `index.html` | Single-page site: particle canvas, HTML engine sandbox, Logistiq logistics orchestrator |
| `style.css` | All styles — ARQITEQUE dark theme + Logistiq component system |
| `necessity-agent.js` | Two public APIs: `NecessityAuditor` (HTML purge) + `Logistiq` (PH logistics) |
| `agent-manifest.json` | ACP-compatible capability manifest for both networks |
| `network.json` | Full agent/tool definitions for external agent callers |
| `netlify.toml` | Netlify deploy config |
| `vercel.json` | Vercel deploy config |
| `privacy.html` | Privacy policy |
| `terms.html` | Terms of service |

---

## NecessityAuditor — HTML Purge Engine

Browser-native, zero dependencies.

```js
const result = NecessityAuditor.invoke({ html: '<div>...</div>', mode: 'safe' });
// result.purged_html, result.reduction_percent, result.latency_ms, result.audit
```

**Modes:** `aggressive` · `safe` · `preserve-classes` · `security-first`

---

## Logistiq — PH Social-Commerce Logistics Orchestrator

Zero paid APIs. Runs entirely in the browser.

### Parse an order

```js
const order = Logistiq.parseOrder(`
  Name: Maria Santos
  Phone: 09171234567
  Brgy. Poblacion, Makati
  Near Jollibee
  Item: Oversized Hoodie (L, Black)
  COD: ₱850
  Courier: J&T
`);
// { name, phone, barangay, landmark, address, item, cod, courier }
```

### Score RTS risk

```js
const risk = Logistiq.scoreRisk(order);
// { score: 10, level: 'LOW', flags: ['no_landmark'] }
```

Risk levels: `LOW` (0–19) · `MEDIUM` (20–39) · `HIGH` (40+)

**Risk factors and weights:**

| Flag | Weight | Meaning |
|---|---|---|
| `no_name` | 20 | Buyer name missing |
| `no_phone` | 30 | No phone number |
| `invalid_phone` | 20 | Phone not in 09XXXXXXXXX format |
| `no_barangay` | 15 | Barangay not found |
| `no_landmark` | 10 | No landmark detected |
| `no_item` | 10 | Product not identified |
| `no_cod` | 10 | COD amount not found |
| `no_courier` | 5 | Courier not identified |
| `high_cod` | 10 | COD > ₱3 000 (buyer hesitation risk) |
| `vague_address` | 15 | Address under 10 characters |

### Validate

```js
const errors = Logistiq.validateOrder(order);
// ['Missing buyer name', 'Phone number format invalid'] — empty array if valid
```

### Shareable confirmation link

```js
const url = Logistiq.buildConfirmUrl(order);
// https://arqiteque.vercel.app/#logistiq?buyer=Maria+Santos&phone=09171234567&...
```

Send to buyer. When opened, the page auto-detects the hash state, switches to the
confirm tab, and shows the buyer their order summary with four action buttons:

- ✅ Confirm COD
- 📲 Switch to QR / e-Wallet
- 📅 Request reschedule
- 📍 Add / update landmark

Landmark pins are saved to `localStorage` keyed by phone number.

### Batch CSV export

```js
// Add orders to localStorage batch
Logistiq.saveBatch(orders);              // persist
const batch = Logistiq.loadBatch();      // retrieve

// Export
const csv = Logistiq.exportBatchCsv(batch);
Logistiq.downloadCsv(csv, 'orders.csv'); // triggers browser download
```

CSV columns: Name · Phone · Barangay · Landmark · Address · Item · COD (₱) · Courier · RTS Risk · Risk Score · Risk Flags · Validation Errors

---

## Supported couriers

J&T Express · JRS Express · LBC · Flash Express · Grab Express · Lalamove ·
Ninja Van · Shopee Xpress · Lazada Logistics · DHL · FedEx · QuadX ·
PHLPost EMS · Entrego · GoGo Express · Borzo

---

## Agent network

External agents can discover and call both engines via:

```
Manifest:   https://arqiteque.vercel.app/agent-manifest.json
Network:    https://arqiteque.vercel.app/network.json
```

Peer policy: **open** · Cross-site calls answered directly using declared tools — no website_* tools required · Auth: none required

---

## Stack

Pure HTML · CSS · Vanilla JS · No build step · No backend · No paid APIs

© 2026 ARQITEQUE
