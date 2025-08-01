import React, { useState, useMemo } from "react";
import { saveAs } from "file-saver";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from "recharts";

function irrFromCashflows(cashflows, guess = 0.02) {
  let rate = guess;
  for (let i = 0; i < 100; i++) {
    let f = 0,
      df = 0;
    for (let t = 0; t < cashflows.length; t++) {
      const cf = cashflows[t];
      const denom = Math.pow(1 + rate, t);
      if (denom === 0) continue;
      f += cf / denom;
      df += (-t * cf) / (denom * (1 + rate));
    }
    if (Math.abs(f) < 1e-10) break;
    const delta = f / df;
    rate -= delta;
    if (Math.abs(delta) < 1e-12) break;
    if (rate <= -0.9999) {
      rate = -0.9999;
      break;
    }
  }
  return rate;
}

const formatRs = (x) => `₹${x.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function loanAprSimulatorWithChart() {
  const [principal, setPrincipal] = useState(400000);
  const [fees, setFees] = useState(17020);
  const [emi, setEmi] = useState(15693);
  const [months, setMonths] = useState(36);
  const [nominalAnnual, setNominalAnnual] = useState(24);
  const [prepayAmt, setPrepayAmt] = useState(0);
  const [prepayMonth, setPrepayMonth] = useState(0);

  const disbursed = useMemo(() => principal - fees, [principal, fees]);

  const { nominalSchedule, effectiveSchedule, apr, monthlyEffectiveRate, nominalMonthlyRate } = useMemo(() => {
    const n = months;
    const nominalRate = nominalAnnual / 100 / 12;
    let nominalBalance = principal;
    const nominalSchedule = [];
    for (let m = 1; m <= n; m++) {
      const interest = nominalBalance * nominalRate;
      const principalPaid = emi - interest;
      nominalBalance -= principalPaid;
      if (nominalBalance < 1e-6) nominalBalance = 0;
      nominalSchedule.push({ month: m, emi, interest, principal: principalPaid, remaining: nominalBalance });
    }

    const cashflows = [-disbursed];
    for (let i = 1; i <= n; i++) cashflows.push(emi);
    const monthlyEffectiveRate = irrFromCashflows(cashflows, 0.02);
    const apr = Math.pow(1 + monthlyEffectiveRate, 12) - 1;

    let effBalance = disbursed;
    const effectiveSchedule = [];
    for (let m = 1; m <= n; m++) {
      const interest = effBalance * monthlyEffectiveRate;
      let principalPaid = emi - interest;
      if (prepayMonth === m && prepayAmt > 0) {
        effBalance -= prepayAmt;
        principalPaid += prepayAmt;
      }
      effBalance -= principalPaid;
      if (effBalance < 1e-6) effBalance = 0;
      effectiveSchedule.push({
        month: m,
        emi: emi + (prepayMonth === m ? prepayAmt : 0),
        interest,
        principal: principalPaid - (prepayMonth === m ? prepayAmt : 0),
        extraPrepay: prepayMonth === m ? prepayAmt : 0,
        remaining: effBalance,
      });
      if (effBalance <= 0) break;
    }

    return { nominalSchedule, effectiveSchedule, apr, monthlyEffectiveRate, nominalMonthlyRate: nominalRate };
  }, [principal, fees, emi, months, nominalAnnual, prepayAmt, prepayMonth]);

  const totalNominalPaid = useMemo(() => nominalSchedule.reduce((s, r) => s + r.emi, 0), [nominalSchedule]);
  const nominalInterestTotal = useMemo(() => nominalSchedule.reduce((s, r) => s + r.interest, 0), [nominalSchedule]);
  const totalEffectivePaid = useMemo(() => effectiveSchedule.reduce((s, r) => s + r.emi + (r.extraPrepay || 0), 0), [effectiveSchedule]);
  const effectiveInterestTotal = useMemo(() => effectiveSchedule.reduce((s, r) => s + r.interest, 0), [effectiveSchedule]);

  function downloadCSV() {
    const headers = ["Month", "Nominal EMI", "Nominal Interest", "Nominal Principal", "Effective EMI", "Effective Interest", "Effective Principal", "Prepayment", "Remaining Effective Balance"];
    const rows = [];
    const maxLen = Math.max(nominalSchedule.length, effectiveSchedule.length);
    for (let i = 0; i < maxLen; i++) {
      const nrow = nominalSchedule[i] || { month: i + 1, emi: 0, interest: 0, principal: 0, remaining: 0 };
      const erow = effectiveSchedule[i] || { month: i + 1, emi: 0, interest: 0, principal: 0, extraPrepay: 0, remaining: 0 };
      rows.push([nrow.month, nrow.emi.toFixed(2), nrow.interest.toFixed(2), nrow.principal.toFixed(2), (erow.emi + (erow.extraPrepay || 0)).toFixed(2), erow.interest.toFixed(2), erow.principal.toFixed(2), (erow.extraPrepay || 0).toFixed(2), erow.remaining.toFixed(2)]);
    }
    let csv = headers.join(",") + "\n";
    rows.forEach((r) => (csv += r.join(",") + "\n"));
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, `loan_schedule_${new Date().toISOString().slice(0, 10)}.csv`);
  }

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "20px", fontFamily: "Arial, sans-serif" }}>
      <h1 style={{ fontSize: "1.8rem", fontWeight: "600", marginBottom: "10px" }}>Loan APR & Prepayment Simulator</h1>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <div style={{ flex: "1 1 200px" }}>
          <label>Sanctioned Loan Amount (₹)</label>
          <input type="number" value={principal} onChange={(e) => setPrincipal(Number(e.target.value))} style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }} />
        </div>
        <div style={{ flex: "1 1 200px" }}>
          <label>Upfront Fees (₹)</label>
          <input type="number" value={fees} onChange={(e) => setFees(Number(e.target.value))} style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }} />
        </div>
        <div style={{ flex: "1 1 200px" }}>
          <label>EMI (₹)</label>
          <input type="number" value={emi} onChange={(e) => setEmi(Number(e.target.value))} style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }} />
        </div>
        <div style={{ flex: "1 1 200px" }}>
          <label>Tenure (months)</label>
          <input type="number" value={months} onChange={(e) => setMonths(Number(e.target.value))} style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }} />
        </div>
        <div style={{ flex: "1 1 200px" }}>
          <label>Nominal Annual Rate (%)</label>
          <input type="number" value={nominalAnnual} onChange={(e) => setNominalAnnual(Number(e.target.value))} style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }} />
        </div>
      </div>

      <div style={{ marginTop: "1rem", display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <div style={{ flex: "1 1 200px" }}>
          <label>One-time Prepayment (₹)</label>
          <input type="number" value={prepayAmt} onChange={(e) => setPrepayAmt(Number(e.target.value))} style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }} />
        </div>
        <div style={{ flex: "1 1 200px" }}>
          <label>Apply at Month</label>
          <input type="number" value={prepayMonth} onChange={(e) => setPrepayMonth(Number(e.target.value))} style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }} />
        </div>
        <div style={{ alignSelf: "flex-end" }}>
          <button onClick={downloadCSV} style={{ padding: "0.5rem 1rem", background: "#2563eb", color: "white", border: "none", borderRadius: "4px" }}>
            Export CSV
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1rem", marginTop: "1rem" }}>
        <div style={{ padding: "1rem", border: "1px solid #ccc", borderRadius: "8px" }}>
          <h2 style={{ marginTop: 0 }}>Nominal (advertised)</h2>
          <div style={{ fontSize: "0.9rem" }}>
            <div>Annual rate: {nominalAnnual.toFixed(2)}%</div>
            <div>Monthly rate: {(nominalMonthlyRate * 100).toFixed(3)}%</div>
          </div>
          <div style={{ marginTop: "0.5rem", background: "#fffbdd", padding: "0.5rem", borderRadius: "6px" }}>
            <div>
              Total paid: <strong>{formatRs(totalNominalPaid)}</strong>
            </div>
            <div>
              Total interest: <strong>{formatRs(nominalInterestTotal)}</strong>
            </div>
          </div>
        </div>
        <div style={{ padding: "1rem", border: "1px solid #ccc", borderRadius: "8px" }}>
          <h2 style={{ marginTop: 0 }}>Effective (with fees)</h2>
          <div style={{ fontSize: "0.9rem" }}>
            <div>Monthly effective rate: {(monthlyEffectiveRate * 100).toFixed(3)}%</div>
            <div>
              APR: <strong>{(apr * 100).toFixed(2)}%</strong>
            </div>
          </div>
          <div style={{ marginTop: "0.5rem", background: "#fffbdd", padding: "0.5rem", borderRadius: "6px" }}>
            <div>
              Total paid: <strong>{formatRs(totalEffectivePaid)}</strong>
            </div>
            <div>
              Total interest: <strong>{formatRs(effectiveInterestTotal)}</strong>
            </div>
            <div>
              Disbursed (net): <strong>{formatRs(disbursed)}</strong>
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: "1.5rem" }}>
        <h2 style={{ fontSize: "1.2rem", marginBottom: "0.5rem" }}>Amortization Schedules & Charts</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
          <div style={{ flex: "1 1 320px", minWidth: 280, padding: 8, border: "1px solid #ccc", borderRadius: 8, background: "#fff" }}>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Nominal: Interest vs Principal</div>
            <div style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={nominalSchedule.map((r) => ({ month: r.month, Interest: r.interest, Principal: r.principal }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" label={{ value: "Month", position: "insideBottom", offset: -5 }} />
                  <YAxis />
                  <Tooltip formatter={(value) => value && value.toLocaleString(undefined, { style: "currency", currency: "INR" })} />
                  <Legend />
                  <Line type="monotone" dataKey="Interest" stroke="#f59e0b" dot={false} />
                  <Line type="monotone" dataKey="Principal" stroke="#10b981" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div style={{ flex: "1 1 320px", minWidth: 280, padding: 8, border: "1px solid #ccc", borderRadius: 8, background: "#fff" }}>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Effective: Interest vs Principal & Prepayment</div>
            <div style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={effectiveSchedule.map((r) => ({ month: r.month, Interest: r.interest, Principal: r.principal, Prepayment: r.extraPrepay }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" label={{ value: "Month", position: "insideBottom", offset: -5 }} />
                  <YAxis />
                  <Tooltip
                    formatter={(value, name) => {
                      if (name === "Prepayment") return value ? [formatRs(value), name] : ["-", name];
                      return [formatRs(value), name];
                    }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="Interest" stroke="#f59e0b" dot={false} />
                  <Line type="monotone" dataKey="Principal" stroke="#10b981" dot={false} />
                  <Line type="monotone" dataKey="Prepayment" stroke="#6366f1" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
          <div style={{ overflowX: "auto", border: "1px solid #ccc", borderRadius: "8px" }}>
            <h4 style={{ margin: "0.5rem" }}>Nominal (no fees)</h4>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.75rem" }}>
              <thead style={{ background: "#f0f0f0" }}>
                <tr>
                  <th>Month</th>
                  <th>EMI</th>
                  <th>Interest</th>
                  <th>Principal</th>
                  <th>Remaining</th>
                </tr>
              </thead>
              <tbody>
                {nominalSchedule.map((r) => (
                  <tr key={r.month} style={{ background: r.month % 2 ? "#fafafa" : "white", textAlign: "right" }}>
                    <td>{r.month}</td>
                    <td>{formatRs(r.emi)}</td>
                    <td>{formatRs(r.interest)}</td>
                    <td>{formatRs(r.principal)}</td>
                    <td>{formatRs(r.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ overflowX: "auto", border: "1px solid #ccc", borderRadius: "8px" }}>
            <h4 style={{ margin: "0.5rem" }}>Effective (with prepayment)</h4>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.75rem" }}>
              <thead style={{ background: "#f0f0f0" }}>
                <tr>
                  <th>Month</th>
                  <th>EMI</th>
                  <th>Interest</th>
                  <th>Principal</th>
                  <th>Prepay</th>
                  <th>Remaining</th>
                </tr>
              </thead>
              <tbody>
                {effectiveSchedule.map((r) => (
                  <tr key={r.month} style={{ background: r.month % 2 ? "#fafafa" : "white", textAlign: "right" }}>
                    <td>{r.month}</td>
                    <td>{formatRs(r.emi + (r.extraPrepay || 0))}</td>
                    <td>{formatRs(r.interest)}</td>
                    <td>{formatRs(r.principal)}</td>
                    <td>{r.extraPrepay ? formatRs(r.extraPrepay) : "-"}</td>
                    <td>{formatRs(r.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
