import { useState, useRef } from "react";
import {
  CheckCircle, XCircle, AlertTriangle, Camera, ArrowLeft,
  Upload, Scan, Truck, Package, ClipboardList, ChevronRight,
  Download, FileText, Flag, MessageSquare, Bell, ShieldAlert
} from "lucide-react";

const rnd = () => Math.random().toString(36).substr(2, 8).toUpperCase();
const genUnits = (sid, total) => {
  const n = Math.max(3, Math.ceil(total * 0.1));
  return Array.from({ length: n }, (_, i) => ({
    id: `${sid}-U${String(i + 1).padStart(3, "0")}`,
    serial: `SN-${rnd()}`, status: null,
    failReason: "", failPhoto: null, note: "",
  }));
};

const INIT = [
  { id:"SHP-001", po:"PO-2024-881", supplier:"Acme Electronics",  expBoxes:20, recBoxes:"",  sealOk:false, photo:null,             status:"Pending",        totalUnits:50, l1Note:"", escalated:false },
  { id:"SHP-002", po:"PO-2024-882", supplier:"Global Parts Ltd",   expBoxes:15, recBoxes:"",  sealOk:false, photo:null,             status:"Pending",        totalUnits:30, l1Note:"", escalated:false },
  { id:"SHP-003", po:"PO-2024-879", supplier:"TechSupply Co.",     expBoxes:8,  recBoxes:8,   sealOk:true,  photo:"pallet_003.jpg", status:"L1_Completed",   totalUnits:20, l1Note:"Minor dust on outer cartons", escalated:false },
  { id:"SHP-004", po:"PO-2024-875", supplier:"FastShip Inc.",      expBoxes:12, recBoxes:12,  sealOk:true,  photo:"pallet_004.jpg", status:"L2_In_Progress", totalUnits:30, l1Note:"", escalated:false },
].map(s => ({ ...s, units: genUnits(s.id, s.totalUnits) }));

const SMETA = {
  Pending:        { label:"Pending",    cls:"bg-gray-100 text-gray-600"   },
  L1_Completed:   { label:"L1 Done",   cls:"bg-blue-100 text-blue-700"   },
  L2_In_Progress: { label:"Inspecting",cls:"bg-amber-100 text-amber-700" },
  Closed:         { label:"Closed",    cls:"bg-green-100 text-green-700" },
  Escalated:      { label:"Escalated", cls:"bg-red-100 text-red-700"     },
};
const FAIL_REASONS = ["Physical damage","Wrong item","Missing component","Packaging defect","Functional failure","Label mismatch"];
const FAIL_THRESHOLD = 0.2; // 20% fail rate triggers escalation suggestion

export default function SwiftQC() {
  const [ships, setShips] = useState(INIT);
  const [view, setView]   = useState("dash");
  const [actId, setActId] = useState(null);
  const [uidx, setUidx]   = useState(0);
  const [escalateModal, setEscalateModal] = useState(false);
  const [escalateNote, setEscalateNote]   = useState("");
  const photoRef  = useRef();
  const palletRef = useRef();

  const ship = ships.find(s => s.id === actId);
  const upd  = (id, p) => setShips(prev => prev.map(s => s.id === id ? { ...s, ...p } : s));
  const updU = (sid, uid, p) => setShips(prev => prev.map(s =>
    s.id === sid ? { ...s, units: s.units.map(u => u.id === uid ? { ...u, ...p } : u) } : s
  ));

  const openL1 = id => { setActId(id); setView("l1"); };
  const openL2 = id => {
    const s = ships.find(sh => sh.id === id);
    const fi = s?.units.findIndex(u => u.status === null) ?? 0;
    setActId(id); setUidx(Math.max(0, fi)); setView("l2");
  };
  const goL2 = () => { upd(ship.id, { status: "L2_In_Progress" }); openL2(ship.id); };

  const unit      = ship?.units?.[uidx];
  const total     = ship?.units?.length || 0;
  const inspected = ship?.units?.filter(u => u.status !== null).length || 0;
  const progress  = total ? Math.round((inspected / total) * 100) : 0;
  const l1Valid   = ship && ship.recBoxes !== "" && ship.sealOk && ship.photo;
  const canNext   = unit?.status === "Fail" ? !!(unit.failReason && unit.failPhoto) : !!unit?.status;

  const getSummary = s => ({
    pass:  s.units.filter(u => u.status === "Pass").length,
    minor: s.units.filter(u => u.status === "Minor Damage").length,
    fail:  s.units.filter(u => u.status === "Fail").length,
  });

  const nextUnit = () => {
    if (!canNext) return;
    if (uidx < total - 1) { setUidx(uidx + 1); return; }
    const sum = getSummary({ ...ship, units: ship.units.map((u, i) => i === uidx ? { ...u } : u) });
    const failRate = sum.fail / total;
    upd(ship.id, { status: failRate >= FAIL_THRESHOLD ? "Escalated" : "Closed" });
    setView("l2done");
  };

  const handleEscalate = () => {
    upd(ship.id, { escalated: true, escalateNote, status: "Escalated" });
    setEscalateModal(false);
    setEscalateNote("");
  };

  const exportCSV = s => {
    const sum = getSummary(s);
    const rows = [
      ["SwiftQC Inspection Report"],
      ["Shipment ID", s.id], ["PO Number", s.po], ["Supplier", s.supplier],
      ["Date", new Date().toLocaleDateString()], ["Status", s.status],
      ["Expected Boxes", s.expBoxes], ["Received Boxes", s.recBoxes],
      ["Seal OK", s.sealOk ? "Yes" : "No"], ["L1 Notes", s.l1Note || "—"],
      [""],
      ["--- Unit Results ---"],
      ["Pass", sum.pass], ["Minor Damage", sum.minor], ["Fail", sum.fail],
      ["Pass Rate", `${total ? Math.round(sum.pass/total*100) : 0}%`],
      [""],
      ["Unit ID", "Serial", "Status", "Fail Reason", "Note"],
      ...s.units.map(u => [u.id, u.serial, u.status || "Not inspected", u.failReason || "—", u.note || "—"]),
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `SwiftQC_${s.id}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  const exportJSON = s => {
    const blob = new Blob([JSON.stringify({ ...s, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `SwiftQC_${s.id}.json`;
    a.click();
  };

  const escalated = ships.filter(s => s.status === "Escalated").length;
  const counts = {
    Pending: ships.filter(s => s.status === "Pending").length,
    L1_Completed: ships.filter(s => s.status === "L1_Completed").length,
    L2_In_Progress: ships.filter(s => s.status === "L2_In_Progress").length,
    Closed: ships.filter(s => s.status === "Closed").length,
  };

  /* ─── DASHBOARD ─────────────────────────────────────── */
  if (view === "dash") return (
    <div style={{fontFamily:"Inter,system-ui,sans-serif"}} className="min-h-screen bg-gray-50 max-w-lg mx-auto">
      <div className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-xl"><Package className="w-5 h-5 text-white" /></div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 leading-none">SwiftQC</h1>
              <p className="text-xs text-gray-400">Warehouse Quality Control</p>
            </div>
          </div>
          {escalated > 0 && (
            <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-full px-3 py-1.5">
              <Bell className="w-3.5 h-3.5 text-red-600" />
              <span className="text-xs font-bold text-red-700">{escalated} Escalated</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 p-4">
        {[
          { label:"Pending",   val:counts.Pending,        bg:"bg-gray-100",  txt:"text-gray-700"  },
          { label:"L1 Done",   val:counts.L1_Completed,   bg:"bg-blue-50",   txt:"text-blue-700"  },
          { label:"Active",    val:counts.L2_In_Progress, bg:"bg-amber-50",  txt:"text-amber-700" },
          { label:"Closed",    val:counts.Closed,         bg:"bg-green-50",  txt:"text-green-700" },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-xl p-3 text-center`}>
            <div className={`text-2xl font-bold ${s.txt}`}>{s.val}</div>
            <div className={`text-xs font-medium ${s.txt} opacity-80`}>{s.label}</div>
          </div>
        ))}
      </div>

      <div className="px-4 pb-6">
        {escalated > 0 && (
          <div className="mb-3 bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
            <p className="text-xs text-red-700 font-medium">{escalated} shipment{escalated>1?"s":""} flagged — manager review required.</p>
          </div>
        )}
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">All Shipments</p>
        <div className="space-y-2">
          {ships.map(s => {
            const meta = s.status === "Escalated" ? SMETA.Escalated : SMETA[s.status] || SMETA.Pending;
            const isEsc = s.status === "Escalated";
            const isClosed = s.status === "Closed";
            const clickable = !isClosed;
            return (
              <button key={s.id} disabled={!clickable}
                onClick={() => (s.status==="L2_In_Progress"||isEsc) ? openL2(s.id) : openL1(s.id)}
                className={`w-full bg-white rounded-xl border p-4 text-left flex items-center justify-between transition-all disabled:opacity-50 ${isEsc ? "border-red-300 bg-red-50" : "border-gray-200 hover:border-blue-300"}`}>
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${isEsc ? "bg-red-100" : "bg-gray-100"}`}>
                    <Truck className={`w-4 h-4 ${isEsc ? "text-red-500" : "text-gray-500"}`} />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 text-sm">{s.id}</div>
                    <div className="text-xs text-gray-400">{s.supplier} · {s.po}</div>
                    {s.l1Note ? <div className="text-xs text-amber-600 mt-0.5 flex items-center gap-1"><MessageSquare className="w-3 h-3" />{s.l1Note}</div> : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${meta.cls}`}>{meta.label}</span>
                  {clickable && <ChevronRight className="w-4 h-4 text-gray-300" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  /* ─── L1 ─────────────────────────────────────────────── */
  if (view === "l1" && ship) return (
    <div style={{fontFamily:"Inter,system-ui,sans-serif"}} className="min-h-screen bg-gray-50 max-w-lg mx-auto">
      <div className="bg-white border-b border-gray-200 px-4 pt-4 pb-4">
        <button onClick={() => setView("dash")} className="flex items-center gap-1 text-blue-600 text-sm mb-3">
          <ArrowLeft className="w-4 h-4" /> Dashboard
        </button>
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-xl"><Scan className="w-4 h-4 text-white" /></div>
          <div>
            <h2 className="font-bold text-gray-900 leading-none">Level 1: Shipment Receipt</h2>
            <p className="text-xs text-gray-400">{ship.id} · {ship.supplier}</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3 pb-8">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Purchase Order</p>
          <div className="grid grid-cols-2 gap-y-3 text-sm">
            {[["PO Number",ship.po],["Supplier",ship.supplier],["Expected Boxes",ship.expBoxes],["Sample Units",`${ship.units.length} of ${ship.totalUnits}`]]
              .map(([k,v]) => <div key={k}><div className="text-xs text-gray-400">{k}</div><div className="font-semibold text-gray-900">{v}</div></div>)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Step 1 · Scan Shipment ID</p>
          <div className="flex gap-2">
            <input readOnly value={ship.id} className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 font-mono" />
            <button className="bg-blue-600 text-white px-3 py-2 rounded-lg flex items-center gap-1 text-sm font-medium"><Scan className="w-4 h-4" /> Scan</button>
          </div>
          <p className="mt-2 flex items-center gap-1 text-xs text-green-600"><CheckCircle className="w-3 h-3" /> Shipment ID verified</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Step 2 · Box Count</p>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="text-xs text-gray-400 mb-1 block">Received Boxes</label>
              <input type="number" value={ship.recBoxes}
                onChange={e => upd(ship.id, { recBoxes: e.target.value })}
                placeholder={`Expected: ${ship.expBoxes}`}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="text-center pr-2">
              <div className="text-xs text-gray-400">Expected</div>
              <div className="text-3xl font-bold text-gray-900">{ship.expBoxes}</div>
            </div>
          </div>
          {ship.recBoxes !== "" && (
            Number(ship.recBoxes) === ship.expBoxes
              ? <p className="mt-2 flex items-center gap-1 text-xs text-green-600"><CheckCircle className="w-3 h-3" /> Quantity matches PO</p>
              : <p className="mt-2 flex items-center gap-1 text-xs text-red-500"><XCircle className="w-3 h-3" /> Mismatch — {Math.abs(Number(ship.recBoxes) - ship.expBoxes)} boxes off</p>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Step 3 · Seal Integrity</p>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-900 text-sm">Pallet Seal Intact?</div>
              <div className="text-xs text-gray-400">Verify all packaging seals</div>
            </div>
            <button onClick={() => upd(ship.id, { sealOk: !ship.sealOk })}
              className={`relative inline-flex h-7 w-12 rounded-full transition-colors ${ship.sealOk ? "bg-green-500" : "bg-gray-300"}`}>
              <span className={`inline-block h-5 w-5 mt-1 transform rounded-full bg-white shadow transition-transform ${ship.sealOk ? "translate-x-6" : "translate-x-1"}`} />
            </button>
          </div>
          {ship.sealOk && <p className="mt-2 flex items-center gap-1 text-xs text-green-600"><CheckCircle className="w-3 h-3" /> Seal confirmed intact</p>}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Step 4 · Proof of Condition</p>
          <input ref={palletRef} type="file" accept="image/*" className="hidden"
            onChange={e => { if (e.target.files[0]) upd(ship.id, { photo: e.target.files[0].name }); }} />
          {ship.photo ? (
            <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-3">
              <Camera className="w-5 h-5 text-green-600 shrink-0" />
              <div className="flex-1 min-w-0"><div className="text-sm font-semibold text-green-800">Photo attached</div><div className="text-xs text-green-600 truncate">{ship.photo}</div></div>
              <button onClick={() => upd(ship.id, { photo: null })} className="text-gray-400 text-sm shrink-0">✕</button>
            </div>
          ) : (
            <button onClick={() => palletRef.current?.click()}
              className="w-full border-2 border-dashed border-gray-200 rounded-xl p-5 flex flex-col items-center gap-2 text-gray-400 hover:border-blue-400 hover:text-blue-500 transition-colors">
              <Upload className="w-6 h-6" /><span className="text-sm font-semibold">Upload Pallet Photo</span><span className="text-xs">Required for verification</span>
            </button>
          )}
        </div>

        {/* L1 Notes */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" /> Shipment Notes <span className="text-gray-300 font-normal">(Optional)</span>
          </p>
          <textarea rows={3} value={ship.l1Note}
            onChange={e => upd(ship.id, { l1Note: e.target.value })}
            placeholder="e.g. Minor dents on outer carton, driver mentioned delay..."
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:border-blue-400" />
        </div>

        <button onClick={goL2} disabled={!l1Valid}
          className={`w-full py-4 rounded-xl font-semibold text-base flex items-center justify-center gap-2 transition-colors ${l1Valid ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-gray-100 text-gray-400 cursor-not-allowed"}`}>
          Proceed to Level 2 Inspection <ChevronRight className="w-5 h-5" />
        </button>
        {!l1Valid && <p className="text-center text-xs text-gray-400">Complete all 4 steps above to proceed</p>}
      </div>
    </div>
  );

  /* ─── L2 ─────────────────────────────────────────────── */
  if (view === "l2" && ship && unit) return (
    <div style={{fontFamily:"Inter,system-ui,sans-serif"}} className="min-h-screen bg-gray-50 max-w-lg mx-auto">
      <div className="bg-white border-b border-gray-200 px-4 pt-4 pb-4">
        <button onClick={() => setView("l1")} className="flex items-center gap-1 text-blue-600 text-sm mb-3">
          <ArrowLeft className="w-4 h-4" /> Back to L1
        </button>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="bg-amber-500 p-2 rounded-xl"><ClipboardList className="w-4 h-4 text-white" /></div>
            <div>
              <h2 className="font-bold text-gray-900 leading-none">Level 2: Unit Inspection</h2>
              <p className="text-xs text-gray-400">{ship.id} · {ship.supplier}</p>
            </div>
          </div>
          <span className="text-sm font-bold text-gray-700 bg-gray-100 px-3 py-1 rounded-full">{uidx+1}<span className="text-gray-400 font-normal">/{total}</span></span>
        </div>
        <div>
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>{inspected} inspected</span>
            <span>{total - inspected} remaining · {progress}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-blue-500 rounded-full transition-all duration-500" style={{ width:`${progress}%` }} />
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3 pb-8">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex justify-between mb-4">
            <div><p className="text-xs text-gray-400 uppercase tracking-widest">Unit ID</p><p className="font-bold text-gray-900">{unit.id}</p></div>
            <div className="text-right"><p className="text-xs text-gray-400 uppercase tracking-widest">Serial</p><p className="font-mono font-semibold text-gray-700">{unit.serial}</p></div>
          </div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2">Checklist</p>
          <div className="space-y-1.5">
            {["Power On / Functional","No Physical Scratches","All Components Present","Label Matches PO"].map(item => (
              <div key={item} className="flex items-center gap-2 text-sm text-gray-700 bg-gray-50 rounded-lg px-3 py-2">
                <div className="w-4 h-4 rounded border-2 border-gray-300 flex items-center justify-center shrink-0">
                  {unit.status === "Pass" && <div className="w-2 h-2 bg-green-500 rounded" />}
                </div>
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { s:"Pass",         icon:<CheckCircle className="w-8 h-8" />,   act:"bg-green-500 border-green-500 text-white", def:"bg-white border-gray-200 text-gray-600 hover:border-green-400 hover:text-green-600" },
            { s:"Minor Damage", icon:<AlertTriangle className="w-8 h-8" />, act:"bg-amber-400 border-amber-400 text-white", def:"bg-white border-gray-200 text-gray-600 hover:border-amber-400 hover:text-amber-600" },
            { s:"Fail",         icon:<XCircle className="w-8 h-8" />,       act:"bg-red-500 border-red-500 text-white",     def:"bg-white border-gray-200 text-gray-600 hover:border-red-400 hover:text-red-600"   },
          ].map(({ s, icon, act, def }) => (
            <button key={s} onClick={() => updU(ship.id, unit.id, { status: s })}
              className={`py-5 rounded-xl flex flex-col items-center gap-1.5 text-xs font-bold border-2 transition-all ${unit.status === s ? act : def}`}>
              {icon}
              {s === "Minor Damage" ? "Minor" : s}
            </button>
          ))}
        </div>

        {unit.status === "Fail" && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3">
            <p className="text-sm font-semibold text-red-800 flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Failure Details Required</p>
            <div>
              <label className="text-xs text-red-700 mb-1 block">Reason *</label>
              <select value={unit.failReason}
                onChange={e => updU(ship.id, unit.id, { failReason: e.target.value })}
                className="w-full border border-red-300 rounded-lg px-3 py-2 text-sm bg-white">
                <option value="">Select reason…</option>
                {FAIL_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <input ref={photoRef} type="file" accept="image/*" className="hidden"
                onChange={e => { if (e.target.files[0]) updU(ship.id, unit.id, { failPhoto: e.target.files[0].name }); }} />
              {unit.failPhoto ? (
                <div className="flex items-center gap-2 bg-white border border-red-200 rounded-lg p-3">
                  <Camera className="w-4 h-4 text-red-500 shrink-0" />
                  <span className="text-xs text-red-700 flex-1 truncate">{unit.failPhoto}</span>
                  <button onClick={() => updU(ship.id, unit.id, { failPhoto: null })} className="text-gray-400 text-sm">✕</button>
                </div>
              ) : (
                <button onClick={() => photoRef.current?.click()}
                  className="w-full border-2 border-dashed border-red-300 rounded-lg p-3 flex items-center justify-center gap-2 text-red-600 text-sm font-semibold hover:bg-red-100 transition-colors">
                  <Camera className="w-4 h-4" /> Attach Failure Photo *
                </button>
              )}
            </div>
          </div>
        )}

        {/* Per-unit note */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" /> Unit Note <span className="text-gray-300 font-normal">(Optional)</span>
          </p>
          <textarea rows={2} value={unit.note}
            onChange={e => updU(ship.id, unit.id, { note: e.target.value })}
            placeholder="e.g. Minor scratch on back panel, cosmetic only..."
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:border-blue-400" />
        </div>

        {unit.status && (
          <button onClick={nextUnit} disabled={!canNext}
            className={`w-full py-4 rounded-xl font-semibold text-base flex items-center justify-center gap-2 transition-colors ${canNext ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-gray-100 text-gray-400 cursor-not-allowed"}`}>
            {uidx < total - 1 ? <>Next Unit <ChevronRight className="w-5 h-5" /></> : "Complete Inspection ✓"}
          </button>
        )}
        {unit.status === "Fail" && !canNext && (
          <p className="text-center text-xs text-red-400">Add failure reason and photo to continue</p>
        )}
      </div>
    </div>
  );

  /* ─── L2 DONE ─────────────────────────────────────────── */
  if (view === "l2done" && ship) {
    const sum = getSummary(ship);
    const failRate = total ? sum.fail / total : 0;
    const autoEsc  = ship.status === "Escalated";
    const passRate = total ? Math.round(sum.pass / total * 100) : 0;
    const noteUnits = ship.units.filter(u => u.note);

    return (
      <div style={{fontFamily:"Inter,system-ui,sans-serif"}} className="min-h-screen bg-gray-50 max-w-lg mx-auto">
        <div className="bg-white border-b border-gray-200 px-4 py-4">
          <button onClick={() => setView("dash")} className="flex items-center gap-1 text-blue-600 text-sm">
            <ArrowLeft className="w-4 h-4" /> Dashboard
          </button>
        </div>

        <div className="p-4 space-y-4 pb-10">
          {/* Header */}
          <div className={`rounded-xl p-5 flex flex-col items-center text-center border ${autoEsc ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200"}`}>
            <div className={`p-4 rounded-full mb-3 ${autoEsc ? "bg-red-100" : "bg-green-100"}`}>
              {autoEsc ? <Flag className="w-10 h-10 text-red-600" /> : <CheckCircle className="w-10 h-10 text-green-600" />}
            </div>
            <h2 className={`text-lg font-bold ${autoEsc ? "text-red-800" : "text-green-800"}`}>
              {autoEsc ? "Inspection Flagged" : "Inspection Complete!"}
            </h2>
            <p className={`text-sm mt-1 ${autoEsc ? "text-red-600" : "text-green-600"}`}>
              {autoEsc
                ? `Fail rate ${Math.round(failRate*100)}% exceeds threshold — manager review required.`
                : `Shipment ${ship.id} is ready for put-away.`}
            </p>
          </div>

          {/* Stats */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Inspection Summary</p>
            <div className="grid grid-cols-3 gap-3 text-center mb-4">
              {[["Pass",sum.pass,"text-green-600","bg-green-50"],["Minor",sum.minor,"text-amber-600","bg-amber-50"],["Fail",sum.fail,"text-red-600","bg-red-50"]].map(([l,c,t,b]) => (
                <div key={l} className={`${b} rounded-xl p-4`}>
                  <div className={`text-3xl font-bold ${t}`}>{c}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{l}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>Pass Rate</span><span className="font-semibold text-gray-700">{passRate}%</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all duration-700"
                style={{ width:`${passRate}%`, background: passRate >= 80 ? "#22c55e" : passRate >= 60 ? "#f59e0b" : "#ef4444" }} />
            </div>
          </div>

          {/* Shipment notes */}
          {ship.l1Note && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5" /> Shipment Note</p>
              <p className="text-sm text-gray-700">{ship.l1Note}</p>
            </div>
          )}

          {/* Unit notes */}
          {noteUnits.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5" /> Unit Notes ({noteUnits.length})</p>
              <div className="space-y-2">
                {noteUnits.map(u => (
                  <div key={u.id} className="bg-gray-50 rounded-lg px-3 py-2">
                    <div className="font-mono text-xs text-gray-400 mb-0.5">{u.id}</div>
                    <div className="text-sm text-gray-700">{u.note}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Escalation */}
          {(autoEsc || ship.escalated) && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                <p className="text-sm font-bold text-red-800">Manager Escalation Active</p>
              </div>
              {ship.escalateNote && <p className="text-xs text-red-700 bg-red-100 rounded-lg p-2">"{ship.escalateNote}"</p>}
              <p className="text-xs text-red-500 mt-2">A notification has been logged for the manager.</p>
            </div>
          )}

          {/* Manual escalate */}
          {!ship.escalated && !autoEsc && (
            <button onClick={() => setEscalateModal(true)}
              className="w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 bg-white border-2 border-red-200 text-red-600 hover:bg-red-50 transition-colors">
              <Flag className="w-4 h-4" /> Flag for Manager Review
            </button>
          )}

          {/* Export */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Export Report</p>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => exportCSV(ship)}
                className="flex items-center justify-center gap-2 bg-gray-900 text-white rounded-xl py-3 text-sm font-semibold hover:bg-gray-700 transition-colors">
                <FileText className="w-4 h-4" /> Export CSV
              </button>
              <button onClick={() => exportJSON(ship)}
                className="flex items-center justify-center gap-2 bg-white border-2 border-gray-200 text-gray-700 rounded-xl py-3 text-sm font-semibold hover:border-gray-400 transition-colors">
                <Download className="w-4 h-4" /> Export JSON
              </button>
            </div>
          </div>

          {!autoEsc && !ship.escalated && (
            <button onClick={() => { upd(ship.id, { status: "Closed" }); setView("dash"); }}
              className="w-full bg-green-600 text-white py-4 rounded-xl font-semibold text-base hover:bg-green-700 transition-colors">
              ✓ Mark Inventory Ready for Put-away
            </button>
          )}
          {(autoEsc || ship.escalated) && (
            <button onClick={() => setView("dash")}
              className="w-full bg-gray-100 text-gray-700 py-4 rounded-xl font-semibold text-base hover:bg-gray-200 transition-colors">
              Return to Dashboard
            </button>
          )}
        </div>

        {/* Escalate Modal */}
        {escalateModal && (
          <div className="fixed inset-0 bg-black bg-opacity-40 flex items-end justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="bg-red-100 p-2 rounded-xl"><Flag className="w-5 h-5 text-red-600" /></div>
                <div>
                  <h3 className="font-bold text-gray-900">Flag for Manager Review</h3>
                  <p className="text-xs text-gray-400">Add a note explaining why this shipment needs attention</p>
                </div>
              </div>
              <textarea rows={4} value={escalateNote}
                onChange={e => setEscalateNote(e.target.value)}
                placeholder="e.g. Multiple units with packaging defects, possible transit damage..."
                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:border-red-400" />
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => setEscalateModal(false)}
                  className="py-3 rounded-xl font-semibold text-sm bg-gray-100 text-gray-700">Cancel</button>
                <button onClick={handleEscalate} disabled={!escalateNote.trim()}
                  className={`py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 ${escalateNote.trim() ? "bg-red-600 text-white hover:bg-red-700" : "bg-gray-100 text-gray-400 cursor-not-allowed"}`}>
                  <Flag className="w-4 h-4" /> Escalate
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}