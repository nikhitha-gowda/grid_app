import { ArrowRight, ArrowUpRight, BarChart3, Database, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import GridLandscape from "../components/GridLandscape";

export default function HomePage() {
  return (
    <div className="home-page">
      <section className="welcome-hero">
        <div className="hero-copy">
          <span className="overline"><Sparkles size={14} /> GRID INTELLIGENCE, MADE CLEAR</span>
          <h1>See tomorrow’s power<br />demand <span>today.</span></h1>
          <p>Understand the signals shaping your grid. Explore load patterns, renewable output and a transparent hourly estimate — all in one place.</p>
          <div className="hero-actions"><Link className="button-primary" to="/dashboard">Open dashboard <ArrowRight size={17} /></Link><Link className="button-quiet" to="/data-input">Add your data <ArrowUpRight size={16} /></Link></div>
          <div className="hero-note"><span className="live-dot" /> Clear, local-first energy insights</div>
        </div>
        <div className="hero-visual"><GridLandscape compact /></div>
      </section>
      <section className="home-section">
        <div className="section-heading"><div><span className="overline muted">YOUR ENERGY WORKSPACE</span><h2>One grid. A clearer picture.</h2></div><Link className="text-link" to="/dashboard">Explore insights <ArrowRight size={16} /></Link></div>
        <div className="feature-grid">
          <Link className="feature-card" to="/dashboard"><span className="feature-icon blue"><BarChart3 size={19} /></span><span className="feature-number">01 / MONITOR</span><h3>Track the pulse</h3><p>See load, energy mix and regional demand at a glance.</p><ArrowUpRight className="feature-arrow" size={18} /></Link>
          <Link className="feature-card" to="/prediction"><span className="feature-icon violet"><Sparkles size={19} /></span><span className="feature-number">02 / ESTIMATE</span><h3>Look ahead</h3><p>Explore a transparent hourly estimate shaped by temperature.</p><ArrowUpRight className="feature-arrow" size={18} /></Link>
          <Link className="feature-card" to="/data-input"><span className="feature-icon green"><Database size={19} /></span><span className="feature-number">03 / PERSONALIZE</span><h3>Bring your data</h3><p>Enter observations or upload a CSV to update every view.</p><ArrowUpRight className="feature-arrow" size={18} /></Link>
        </div>
      </section>
    </div>
  );
}
