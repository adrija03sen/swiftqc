# SwiftQC — Warehouse Quality Control App

A mobile-first warehouse QC inspection tool that streamlines the two-level shipment verification process — from bulk pallet receipt to unit-level inspection — with built-in accountability, escalation logic, and exportable reports.

---

## 🚀 Live Demo

> [swiftqc.vercel.app](https://swiftqc.vercel.app) *(replace with your deployed URL)*

---

## 📸 Screenshots

> *(Add screenshots here after deployment)*

---

## 🧩 Problem Statement

Warehouse QC teams often rely on paper checklists or generic forms that don't enforce workflow order, miss mandatory photo documentation for failed units, or lack any escalation mechanism for high-defect shipments. SwiftQC solves this with a structured, gated two-level inspection flow built for mobile use on the warehouse floor.

---

## ✨ Features

### Dashboard
- Live shipment list with status badges — `Pending`, `L1 Done`, `Inspecting`, `Closed`, `Escalated`
- Summary stats row that updates in real time
- Manager alert banner when any shipment is escalated

### Level 1 — Shipment Receipt (Gatekeeper)
- Shipment ID scan & verification
- Box count validation against Purchase Order — flags mismatches instantly
- Seal integrity toggle
- Mandatory pallet photo upload — **"Proceed to L2" is locked until all 4 steps are complete**
- Free-text shipment notes field

### Level 2 — Unit-Level Inspection (Deep Dive)
- Randomised 10% sampling logic (e.g. 50 units → inspect 5)
- Live progress bar showing units inspected vs remaining
- Three large touch-friendly action buttons per unit: **Pass / Minor Damage / Fail**
- Fail gate: Submit is blocked until a failure reason is selected from a dropdown **and** a photo is attached
- Per-unit notes field

### Escalation
- **Auto-escalation**: If the fail rate hits ≥ 20%, the shipment is automatically flagged for manager review at the end of L2
- **Manual escalation**: Any completed inspection can be manually flagged via a modal with a required reason note
- Escalated shipments block put-away until reviewed

### Export
- **CSV export** — structured report with shipment info, PO details, unit-by-unit results, fail reasons, and all notes
- **JSON export** — raw data object ready for backend or ERP integration

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| UI Framework | React 18 |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| State Management | React `useState` / `useRef` |
| Deployment | Vercel |

---

## 🗂 Data Model

```js
Shipment {
  id: String,           // e.g. "SHP-001"
  po: String,           // Purchase Order number
  supplier: String,
  expBoxes: Number,     // Expected box count from PO
  recBoxes: Number,     // Received box count (entered during L1)
  sealOk: Boolean,
  photo: String,        // Pallet photo filename
  l1Note: String,       // Optional shipment-level note
  status: Enum,         // Pending | L1_Completed | L2_In_Progress | Closed | Escalated
  escalated: Boolean,
  escalateNote: String,
  units: Unit[]
}

Unit {
  id: String,           // e.g. "SHP-001-U001"
  serial: String,       // Scanned serial number
  status: Enum,         // Pass | Minor Damage | Fail | null
  failReason: String,
  failPhoto: String,
  note: String
}
```

---

## 📐 Architecture Highlights

- **Finite State Machine flow** — shipments move strictly through `Pending → L1_Completed → L2_In_Progress → Closed/Escalated`, preventing out-of-order actions
- **Gated progression** — each level is unlocked only when all required fields are validated
- **Business rule implementation** — configurable fail-rate threshold (`FAIL_THRESHOLD = 0.2`) drives auto-escalation
- **Separation of concerns** — UI state, business logic, and data model are cleanly separated, making it straightforward to swap in a real REST API

---

## 🔧 Local Setup

```bash
# Clone the repo
git clone https://github.com/your-username/swiftqc.git
cd swiftqc

# Install dependencies
npm install

# Start dev server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🗺 Roadmap

- [ ] Node.js + Express REST API backend
- [ ] MongoDB integration with the data model above
- [ ] JWT-based authentication (Inspector / Manager roles)
- [ ] Real barcode/QR scanning via device camera
- [ ] Push notifications for manager escalations
- [ ] Offline support with service workers

---

## 👤 Author

**Senad**
- GitHub: [@your-username](https://github.com/your-username)
- LinkedIn: [your-linkedin](https://linkedin.com/in/your-linkedin)

---

## 📄 License

MIT
