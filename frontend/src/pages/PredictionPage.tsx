import {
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
import { Download, Info, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { useGridData } from "../context/DataContext";
import { downloadCsv, getForecast, rowsToCsv } from "../services/api";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

type DayType = "all" | "weekday" | "weekend";

const forecastOptions: ChartOptions<"line"> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: "bottom", labels: { color: "#7e8ba0", boxWidth: 8, usePointStyle: true, padding: 18, font: { size: 9, family: "Manrope" } } },
    tooltip: { intersect: false, mode: "index" },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: "#929daf", font: { size: 9 } }, border: { display: false } },
    y: { grid: { color: "#edf0f5" }, ticks: { color: "#929daf", font: { size: 9 }, callback: (value) => `${value} MW` }, border: { display: false } },
  },
};

function nextDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  parsed.setDate(parsed.getDate() + 1);
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function PredictionPage() {
  const { records, source } = useGridData();
  const regions = useMemo(() => [...new Set(records.map((record) => record.region))].sort(), [records]);
  const [selectedRegion, setSelectedRegion] = useState("");
  const region = regions.includes(selectedRegion) ? selectedRegion : (regions[0] ?? "");
  const regionRecords = records.filter((record) => record.region === region);
  const latestDate = [...new Set(regionRecords.map((record) => record.date))].sort().at(-1) ?? "";
  const targetDate = latestDate ? nextDate(latestDate) : today();
  const [dayType, setDayType] = useState<DayType>("all");
  const [temperature, setTemperature] = useState(20);
  const [humidity, setHumidity] = useState(50);
  const forecast = getForecast(records, region, targetDate, temperature, { humidity, dayType });
  const peak = forecast.reduce((best, row) => row.predicted_load_mw > best.predicted_load_mw ? row : best, forecast[0]);
  const peakRange = peak ? `${peak.lower_mw.toLocaleString()}–${peak.upper_mw.toLocaleString()} MW` : "";
  const labels = forecast.map((row) => `${String(row.hour).padStart(2, "0")}:00`);
  const chartData = {
    labels,
    datasets: [
      { label: "Upper range", data: forecast.map((row) => row.upper_mw), borderColor: "#cfc2f1", backgroundColor: "transparent", pointRadius: 0, borderWidth: 1, borderDash: [4, 4], tension: 0.35 },
      { label: "Illustrative range", data: forecast.map((row) => row.lower_mw), borderColor: "#cfc2f1", backgroundColor: "#a891e81b", pointRadius: 0, borderWidth: 1, borderDash: [4, 4], tension: 0.35, fill: "-1" },
      { label: "Estimated load", data: forecast.map((row) => row.predicted_load_mw), borderColor: "#0b6bcb", backgroundColor: "#0b6bcb12", pointBackgroundColor: "#fff", pointBorderColor: "#0b6bcb", pointRadius: 2, borderWidth: 2.2, tension: 0.35, fill: false },
    ],
  };

  const exportForecast = () => {
    if (!forecast.length) return;
    downloadCsv(rowsToCsv(forecast.map(({ kind, ...row }) => ({ ...row, estimate_type: kind }))), `gridsight-forecast-${region.toLowerCase()}.csv`);
  };

  return (
    <div className="prediction-page">
      <div className="page-title-row">
        <div><span className="eyebrow-small">DEMAND OUTLOOK · {source.toUpperCase()}</span><h1>Prediction</h1><p>Explore a transparent hourly estimate from your region’s historical load.</p></div>
        <span className="estimate-pill"><Sparkles size={13} /> ESTIMATE · NOT ML</span>
      </div>

      <div className="prediction-layout">
        <section className="panel forecast-controls">
          <div className="panel-heading"><div><h2>Forecast conditions</h2><p>Adjust inputs to update the estimate live.</p></div></div>
          <label className="prediction-field"><span>Region</span><select value={region} onChange={(event) => setSelectedRegion(event.target.value)} disabled={!regions.length}>{regions.map((name) => <option key={name}>{name}</option>)}</select></label>
          <label className="prediction-field"><span>Day type</span><select value={dayType} onChange={(event) => setDayType(event.target.value as DayType)}><option value="all">All available days</option><option value="weekday">Weekday observations</option><option value="weekend">Weekend observations</option></select></label>
          <label className="prediction-field"><span>Temperature <b>{temperature}°C</b></span><input type="range" min="0" max="40" step="1" value={temperature} onChange={(event) => setTemperature(event.currentTarget.valueAsNumber)} /><small>Adjusts load by 0.3% per °C from the selected data average.</small></label>
          <label className="prediction-field"><span>Humidity <b>{humidity}%</b></span><input type="range" min="0" max="100" step="1" value={humidity} onChange={(event) => setHumidity(event.currentTarget.valueAsNumber)} /><small>Applies a small 0.05% adjustment per point from the data average.</small></label>
          <div className="estimate-method"><Info size={15} /><p>Each hour starts with its average recorded load for this region. Weather inputs apply a simple adjustment; the shaded band is an illustrative ±8% range, not a model confidence interval.</p></div>
        </section>

        <section className="prediction-results">
          <div className="prediction-kpis">
            <article className="panel prediction-kpi"><span>ESTIMATED PEAK</span><strong>{peak ? <>{peak.predicted_load_mw.toLocaleString()} <em>MW</em></> : "—"}</strong><small>{peak ? `${String(peak.hour).padStart(2, "0")}:00 · ${targetDate}` : "Insufficient data"}</small></article>
            <article className="panel prediction-kpi range-kpi"><span>ILLUSTRATIVE RANGE</span><strong>{peakRange || "—"}</strong><small>At the estimated peak hour</small></article>
          </div>
          <article className="panel forecast-chart-panel"><div className="panel-heading"><div><h2>24-hour load estimate</h2><p>{region || "Select a region"} · {targetDate} · <span className="estimate-inline">Estimate</span></p></div><button className="button-secondary" type="button" onClick={exportForecast} disabled={!forecast.length}><Download size={14} /> Export forecast</button></div>
            {forecast.length ? <div className="forecast-chart"><Line data={chartData} options={forecastOptions} /></div> : <div className="insufficient-state"><span className="insufficient-icon"><Info size={19} /></span><strong>Not enough data for an estimate yet</strong><p>Enter at least six observations across four different hours for this region and day type.</p></div>}
          </article>
        </section>
      </div>
    </div>
  );
}
