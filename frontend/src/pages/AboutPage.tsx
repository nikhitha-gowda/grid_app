import { Activity, Database, Info, ShieldCheck, Thermometer, Wind } from "lucide-react";
import { Link } from "react-router-dom";
import { useGridData } from "../context/DataContext";

const steps = [
  {
    number: "01",
    icon: Database,
    title: "Start with observed demand",
    description: "GridSight groups your records by region and hour, then calculates the average recorded load for each hour.",
  },
  {
    number: "02",
    icon: Thermometer,
    title: "Adjust for conditions",
    description: "Temperature changes the estimate by 0.3% per °C from that region's data average. Humidity applies a small 0.05% adjustment per point; weekday and weekend filters use matching observations.",
  },
  {
    number: "03",
    icon: Activity,
    title: "Show an illustrative range",
    description: "The chart displays a simple ±8% range around each estimate. It is an illustration, not a statistical confidence interval or a measured model error.",
  },
];

export default function AboutPage() {
  const { records, source } = useGridData();

  return (
    <div className="about-page">
      <section className="about-hero">
        <div><span className="eyebrow-small">A TRANSPARENT STARTING POINT</span><h1>Forecasting, without the black box.</h1><p>GridSight makes it easy to explore load patterns and understand exactly where an hourly estimate comes from.</p></div>
        <div className="about-hero-icon"><Wind size={25} /></div>
      </section>

      <div className="about-grid">
        <section className="panel method-panel">
          <div className="panel-heading"><div><h2>How the estimate works</h2><p>A simple baseline until a trained ML model is connected.</p></div></div>
          <div className="method-steps">{steps.map(({ number, icon: Icon, title, description }) => <article className="method-step" key={number}><span className="method-number">{number}</span><span className="method-icon"><Icon size={16} /></span><div><h3>{title}</h3><p>{description}</p></div></article>)}</div>
        </section>

        <aside className="about-side">
          <section className="panel data-status-panel"><div className="panel-heading"><div><h2>Your active dataset</h2><p>Used across Dashboard and Prediction.</p></div><Database size={16} /></div><div className="data-status-value"><span className={source === "Your data" ? "status-green" : ""} />{source}</div><div className="data-status-meta"><strong>{records.length.toLocaleString()}</strong> observations</div><Link className="text-link" to="/data-input">Manage data <span>→</span></Link></section>
          <section className="panel transparency-panel"><span className="transparency-icon"><ShieldCheck size={17} /></span><h2>Built to be clear</h2><p>Demand data stays in your browser. You can inspect, export or reset it at any time. The separate stability page sends its inputs to the configured model API.</p></section>
        </aside>
      </div>

      <section className="panel limitations-panel"><div className="limitations-icon"><Info size={16} /></div><div><h2>What this is — and isn’t</h2><p>This baseline is for learning and demonstration. It is not a trained machine-learning model, a guarantee of future demand or a recommendation for grid operation. Forecast quality depends on the coverage and quality of the data you provide.</p></div></section>
    </div>
  );
}
