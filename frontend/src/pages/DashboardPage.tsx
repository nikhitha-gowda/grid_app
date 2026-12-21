import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Activity, ArrowDownRight, ArrowUpRight, Leaf, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { Link } from "react-router-dom";
import { useGridData } from "../context/DataContext";
import { getForecast } from "../services/api";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler);

const lineOptions: ChartOptions<"line"> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: "bottom", labels: { color: "#7e8ba0", boxWidth: 8, usePointStyle: true, padding: 18, font: { size: 9, family: "Manrope" } } }, tooltip: { intersect: false, mode: "index" } },
  scales: {
    x: { grid: { display: false }, ticks: { color: "#929daf", font: { size: 9 } }, border: { display: false } },
    y: { grid: { color: "#edf0f5" }, ticks: { color: "#929daf", font: { size: 9 }, callback: (value) => `${value} MW` }, border: { display: false } },
  },
};

const barOptions: ChartOptions<"bar"> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip: { intersect: false } },
  scales: {
    x: { grid: { display: false }, ticks: { color: "#929daf", font: { size: 9 } }, border: { display: false } },
    y: { grid: { color: "#edf0f5" }, ticks: { color: "#929daf", font: { size: 9 } }, border: { display: false } },
  },
};

const doughnutOptions: ChartOptions<"doughnut"> = {
  responsive: true,
  maintainAspectRatio: false,
  cutout: "72%",
  plugins: { legend: { position: "bottom", labels: { color: "#7e8ba0", boxWidth: 8, usePointStyle: true, padding: 17, font: { size: 9, family: "Manrope" } } } },
};

function nextDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  parsed.setDate(parsed.getDate() + 1);
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

function shortDate(date: string): string {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${date}T00:00:00`));
}

export default function DashboardPage() {
  const { records, source } = useGridData();
  const regions = useMemo(() => [...new Set(records.map((record) => record.region))].sort(), [records]);
  const [region, setRegion] = useState("");
  const activeRegion = regions.includes(region) ? region : (regions[0] ?? "");
  const regionRecords = records.filter((record) => record.region === activeRegion);
  const dates = [...new Set(regionRecords.map((record) => record.date))].sort();
  const latestDate = dates.at(-1) ?? "";
  const latestDay = regionRecords.filter((record) => record.date === latestDate);
  const latestByHour = Array.from({ length: 24 }, (_, hour) => latestDay.find((record) => record.hour === hour));
  const nextDay = latestDate ? nextDate(latestDate) : "";
  const averageTemperature = regionRecords.length
    ? regionRecords.reduce((sum, record) => sum + record.temperature, 0) / regionRecords.length
    : 20;
  const forecast = getForecast(records, activeRegion, nextDay, averageTemperature);
  const current = [...regionRecords].sort((a, b) => b.date.localeCompare(a.date) || b.hour - a.hour)[0];
  const predictedPeak = forecast.length ? Math.max(...forecast.map((row) => row.predicted_load_mw)) : undefined;
  const totalLoad = regionRecords.reduce((sum, record) => sum + record.load_mw, 0);
  const solarTotal = regionRecords.reduce((sum, record) => sum + record.solar_mw, 0);
  const windTotal = regionRecords.reduce((sum, record) => sum + record.wind_mw, 0);
  const renewableShare = totalLoad ? Math.min(100, Math.round(((solarTotal + windTotal) / totalLoad) * 100)) : 0;
  const historicalRecords = regionRecords.filter((record) => record.date !== latestDate);
  const errorSamples = latestDay.flatMap((record) => {
    const sameHour = historicalRecords.filter((sample) => sample.hour === record.hour);
    if (!sameHour.length || record.load_mw === 0) return [];
    const average = sameHour.reduce((sum, sample) => sum + sample.load_mw, 0) / sameHour.length;
    return [Math.abs(record.load_mw - average) / record.load_mw];
  });
  const forecastError = errorSamples.length
    ? `${(errorSamples.reduce((sum, value) => sum + value, 0) / errorSamples.length * 100).toFixed(1)}%`
    : "—";
  const hours = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`);

  const loadData = {
    labels: hours,
    datasets: [
      { label: "Observed load", data: latestByHour.map((record) => record?.load_mw ?? null), borderColor: "#0b6bcb", backgroundColor: "#0b6bcb18", pointBackgroundColor: "#fff", pointBorderColor: "#0b6bcb", pointRadius: 2, borderWidth: 2.2, tension: 0.35, fill: true },
      { label: "Hourly estimate", data: forecast.map((row) => row.predicted_load_mw), borderColor: "#a891e8", backgroundColor: "transparent", pointRadius: 0, borderWidth: 2, borderDash: [5, 5], tension: 0.35, spanGaps: true },
    ],
  };
  const mixData = {
    labels: ["Solar", "Wind", "Other load"],
    datasets: [{ data: [solarTotal, windTotal, Math.max(0, totalLoad - solarTotal - windTotal)], backgroundColor: ["#eeb64d", "#27a98a", "#dce5ef"], borderWidth: 0, hoverOffset: 4 }],
  };
  const regionNames = regions;
  const regionAverages = regionNames.map((name) => {
    const group = records.filter((record) => record.region === name);
    return group.length ? Math.round(group.reduce((sum, record) => sum + record.load_mw, 0) / group.length) : 0;
  });
  const regionData = {
    labels: regionNames,
    datasets: [{ data: regionAverages, backgroundColor: regionNames.map((name) => name === activeRegion ? "#0b6bcb" : "#b9d5f1"), borderRadius: 5, maxBarThickness: 26 }],
  };
  const renewableData = {
    labels: hours,
    datasets: [
      { label: "Solar", data: latestByHour.map((record) => record?.solar_mw ?? 0), backgroundColor: "#f0bf5b", borderRadius: 2, stack: "renewables" },
      { label: "Wind", data: latestByHour.map((record) => record?.wind_mw ?? 0), backgroundColor: "#51b99a", borderRadius: 2, stack: "renewables" },
    ],
  };

  return (
    <div className="dashboard-page">
      <div className="page-title-row">
        <div><span className="eyebrow-small">GRID OVERVIEW · {source.toUpperCase()}</span><h1>Dashboard</h1><p>A live snapshot of load and renewable output from your current dataset.</p></div>
        <label className="region-select"><span>REGION</span><select value={activeRegion} onChange={(event) => setRegion(event.target.value)} disabled={!regions.length}>{regions.map((name) => <option key={name}>{name}</option>)}</select></label>
      </div>

      <section className="kpi-grid">
        <article className="kpi-card"><div className="kpi-head"><span>Current load</span><span className="kpi-icon blue"><Zap size={15} /></span></div><strong>{current ? <>{current.load_mw.toLocaleString()} <em>MW</em></> : "—"}</strong><small>{current ? `${activeRegion} · ${String(current.hour).padStart(2, "0")}:00` : "No observations yet"}</small></article>
        <article className="kpi-card"><div className="kpi-head"><span>Estimated peak</span><span className="kpi-icon violet"><Activity size={15} /></span></div><strong>{predictedPeak ? <>{predictedPeak.toLocaleString()} <em>MW</em></> : "—"}</strong><small>{forecast.length ? `Estimate · ${shortDate(nextDay)}` : "Need more data to estimate"}</small></article>
        <article className="kpi-card"><div className="kpi-head"><span>Renewable share</span><span className="kpi-icon green"><Leaf size={15} /></span></div><strong>{regionRecords.length ? `${renewableShare}<em>%</em>` : "—"}</strong><small>Solar + wind relative to load</small></article>
        <article className="kpi-card"><div className="kpi-head"><span>Forecast error</span><span className="kpi-icon amber"><ArrowUpRight size={15} /></span></div><strong>{forecastError}</strong><small>{errorSamples.length ? "Historical hourly deviation" : "Need a second day of data"}</small></article>
      </section>

      <section className="dashboard-grid">
        <article className="panel chart-panel load-chart"><div className="panel-heading"><div><h2>Load profile</h2><p>Observed load and hourly average estimate · {activeRegion}</p></div><span className="chart-period">{latestDate ? shortDate(latestDate) : "No data"}</span></div>
          {latestDay.length ? <div className="chart-area"><Line data={loadData} options={lineOptions} /></div> : <div className="chart-empty">Add observations to see the load profile.</div>}
        </article>
        <article className="panel chart-panel mix-chart"><div className="panel-heading"><div><h2>Energy mix</h2><p>Totals in the selected region</p></div></div>
          {regionRecords.length ? <div className="donut-wrap"><Doughnut data={mixData} options={doughnutOptions} /><div className="donut-center"><strong>{renewableShare}%</strong><small>renewable</small></div></div> : <div className="chart-empty">No energy data.</div>}
        </article>
        <article className="panel chart-panel region-chart"><div className="panel-heading"><div><h2>Load by region</h2><p>Average observed demand · MW</p></div></div>
          {records.length ? <div className="chart-area small-chart"><Bar data={regionData} options={barOptions} /></div> : <div className="chart-empty">No regional observations.</div>}
        </article>
        <article className="panel chart-panel renewable-chart"><div className="panel-heading"><div><h2>Renewable output</h2><p>Solar and wind generation · MW</p></div></div>
          {latestDay.length ? <div className="chart-area small-chart"><Bar data={renewableData} options={{ ...barOptions, plugins: { ...barOptions.plugins, legend: { display: true, position: "bottom", labels: { color: "#7e8ba0", boxWidth: 8, usePointStyle: true, padding: 16, font: { size: 9, family: "Manrope" } } } }, scales: { ...barOptions.scales, x: { ...barOptions.scales?.x, stacked: true }, y: { ...barOptions.scales?.y, stacked: true } } }} /></div> : <div className="chart-empty">No renewable output data.</div>}
        </article>
      </section>

      <section className="panel alerts-panel"><div className="panel-heading"><div><h2>Grid notes</h2><p>Simple observations from the selected data — not operational alerts.</p></div><span className="notes-icon"><Activity size={16} /></span></div>
        <div className="alert-list">
          {forecast.length ? <div className="alert-row"><span className="alert-mark green-mark"><ArrowDownRight size={14} /></span><span><strong>Hourly estimate ready</strong><small>Based on {regionRecords.length} {activeRegion} observations with a temperature adjustment.</small></span><span className="alert-state">ESTIMATE</span></div> : <div className="alert-row"><span className="alert-mark amber-mark"><Activity size={14} /></span><span><strong>More observations needed</strong><small>Add at least six observations across four hours in {activeRegion} to produce an hourly estimate.</small></span><Link className="alert-action" to="/data-input">Add data <ArrowUpRight size={12} /></Link></div>}
          {latestDay.length ? <div className="alert-row"><span className="alert-mark blue-mark"><Zap size={14} /></span><span><strong>Latest data: {shortDate(latestDate)}</strong><small>{latestDay.length} hourly {latestDay.length === 1 ? "observation" : "observations"} available for {activeRegion}.</small></span><span className="alert-state">DATA</span></div> : <div className="alert-row"><span><strong>No observations available</strong></span><Link className="alert-action" to="/data-input">Enter data <ArrowUpRight size={12} /></Link></div>}
        </div>
      </section>
    </div>
  );
}
