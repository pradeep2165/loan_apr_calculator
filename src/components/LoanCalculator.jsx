import React, { useState, useEffect, useMemo, useRef } from "react";
import { format } from "date-fns";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { ResponsiveContainer, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, Line } from "recharts";
import "./LoanCalculator.css"; // Core CSS file

const formatINR = (x) => Number(x.toFixed(2)).toLocaleString("en-IN");

function solveDailyRate(principal, payment, days) {
  let low = 0;
  let high = 1;
  let mid = 0;
  for (let i = 0; i < 80; i++) {
    mid = (low + high) / 2;
    const pv = (payment * (1 - Math.pow(1 + mid, -days))) / mid;
    if (pv > principal) low = mid;
    else high = mid;
  }
  return mid;
}

function buildSchedule(principal, dailyPayment, startDateObj, totalDays, dailyRate) {
  const schedule = [];
  let balance = principal;
  const date = new Date(startDateObj);
  for (let day = 1; day <= totalDays; day++) {
    const interest = balance * dailyRate;
    let principalPaid = dailyPayment - interest;
    if (principalPaid > balance) principalPaid = balance;
    const ending = balance - principalPaid;
    schedule.push({
      date: new Date(date),
      day,
      beginning: balance,
      payment: principalPaid + interest,
      interest,
      principal: principalPaid,
      ending: ending < 1e-8 ? 0 : ending,
    });
    balance = ending;
    date.setDate(date.getDate() + 1);
    if (balance <= 0) break;
  }
  return schedule;
}

export default function LoanCalculator({ defaultPrincipal = 500000, defaultDaily = 1032, defaultMonths = 24 }) {
  const [principal, setPrincipal] = useState(defaultPrincipal);
  const [daily, setDaily] = useState(defaultDaily);
  const [months, setMonths] = useState(defaultMonths);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [schedule, setSchedule] = useState([]);
  const summaryRef = useRef();

  const computed = useMemo(() => {
    const P = Number(principal);
    const payment = Number(daily);
    const m = Number(months);
    if (!P || !payment || !m) return null;
    const start = new Date(startDate);
    const end = new Date(start);
    end.setMonth(end.getMonth() + m);
    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((end - start) / msPerDay) + 1;
    const dailyRate = solveDailyRate(P, payment, totalDays);
    const totalPaid = payment * totalDays;
    const interestPaid = totalPaid - P;
    const years = totalDays / 365.2425;
    const flatRateAnnual = (interestPaid / (P * years)) * 100;
    const aprEffective = (Math.pow(1 + dailyRate, 365.2425) - 1) * 100;
    const scheduleArr = buildSchedule(P, payment, start, totalDays, dailyRate);
    return {
      totalDays,
      totalPaid,
      interestPaid,
      flatRateAnnual,
      aprEffective,
      scheduleArr,
    };
  }, [principal, daily, months, startDate]);

  useEffect(() => {
    if (computed) setSchedule(computed.scheduleArr);
  }, [computed]);

  const filtered = useMemo(() => {
    if (!schedule) return [];
    let arr = schedule;
    if (filterFrom) {
      const f = new Date(filterFrom);
      arr = arr.filter((r) => r.date >= f);
    }
    if (filterTo) {
      const t = new Date(filterTo);
      arr = arr.filter((r) => r.date <= t);
    }
    return arr;
  }, [schedule, filterFrom, filterTo]);

  const exportPDF = async () => {
    if (!summaryRef.current) return;
    const element = summaryRef.current;
    const canvas = await html2canvas(element, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "landscape" });
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
    pdf.save(`loan_schedule_${format(new Date(), "yyyyMMdd")}.pdf`);
  };

  const exportCSV = () => {
    if (!schedule || schedule.length === 0) return;
    const headers = ["Date", "Day", "Beginning Balance", "Payment", "Interest", "Principal", "Ending Balance"];
    const lines = [headers.join(",")];
    schedule.forEach((r) => {
      lines.push([format(r.date, "yyyy-MM-dd"), r.day, r.beginning.toFixed(2), r.payment.toFixed(2), r.interest.toFixed(2), r.principal.toFixed(2), r.ending.toFixed(2)].join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `amortization_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const chartData = useMemo(() => {
    if (!schedule) return [];
    return schedule.map((r) => ({
      date: format(r.date, "dd MMM"),
      balance: r.beginning,
    }));
  }, [schedule]);

  return (
    <div className="loan-container">
      <div className="loan-input-summary">
        <div className="loan-card">
          <h2>Loan Inputs</h2>
          <div className="loan-grid">
            <div className="loan-field">
              <label>Principal (₹)</label>
              <input type="number" value={principal} onChange={(e) => setPrincipal(e.target.value)} />
            </div>
            <div className="loan-field">
              <label>Daily Payment (₹)</label>
              <input type="number" value={daily} onChange={(e) => setDaily(e.target.value)} />
            </div>
            <div className="loan-field">
              <label>Tenure (months)</label>
              <input type="number" value={months} onChange={(e) => setMonths(e.target.value)} />
            </div>
            <div className="loan-field">
              <label>Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="loan-card">
          <h2>Summary</h2>
          {computed ? (
            <div className="loan-summary-grid">
              <div className="summary-item">Total Days: {computed.totalDays}</div>
              <div className="summary-item">Total Paid: ₹{formatINR(computed.totalPaid)}</div>
              <div className="summary-item">Interest: ₹{formatINR(computed.interestPaid)}</div>
              <div className="summary-item">Flat Rate / yr: {formatINR(computed.flatRateAnnual)}%</div>
              <div className="summary-item">Estimated APR: {formatINR(computed.aprEffective)}%</div>
            </div>
          ) : (
            <div>Enter valid inputs to compute.</div>
          )}
        </div>
      </div>

      <div ref={summaryRef} className="loan-table-section">
        <div className="loan-filters">
          <div className="loan-field">
            <label>Filter From</label>
            <input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} />
          </div>
          <div className="loan-field">
            <label>Filter To</label>
            <input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} />
          </div>
          <button
            onClick={() => {
              setFilterFrom("");
              setFilterTo("");
            }}
          >
            Clear Filters
          </button>
          <button onClick={exportCSV}>Export CSV</button>
          <button onClick={exportPDF}>Export PDF</button>
        </div>

        <div className="loan-chart-table">
          <div className="loan-chart">
            <h3>Balance Over Time</h3>
            <div className="chart-wrapper">
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={(v) => `₹${formatINR(v)}`} />
                  <Tooltip formatter={(value) => `₹${formatINR(value)}`} />
                  <Line type="monotone" dataKey="balance" stroke="#2563eb" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="loan-table">
            <h3>Amortization Schedule</h3>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Day #</th>
                    <th>Beginning</th>
                    <th>Payment</th>
                    <th>Interest</th>
                    <th>Principal</th>
                    <th>Ending</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.day}>
                      <td>{format(r.date, "yyyy-MM-dd")}</td>
                      <td>{r.day}</td>
                      <td>₹{formatINR(r.beginning)}</td>
                      <td>₹{formatINR(r.payment)}</td>
                      <td>₹{formatINR(r.interest)}</td>
                      <td>₹{formatINR(r.principal)}</td>
                      <td>₹{formatINR(r.ending)}</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7}>No entries for selected filters.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
