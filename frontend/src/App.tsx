import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Database,
  Grid2X2,
  Home,
  Info,
  Menu,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { useGridData } from "./context/DataContext";
import DataInputPage from "./pages/DataInputPage";
import DashboardPage from "./pages/DashboardPage";
import GridPage from "./pages/GridPage";
import HomePage from "./pages/HomePage";
import PredictionPage from "./pages/PredictionPage";
import AboutPage from "./pages/AboutPage";
import StabilityPage from "./pages/StabilityPage";

const navigation = [
  { label: "Home", path: "/", icon: Home, end: true },
  { label: "Dashboard", path: "/dashboard", icon: Grid2X2 },
  { label: "Prediction", path: "/prediction", icon: Activity },
  { label: "Grid stability", path: "/stability", icon: ShieldCheck },
  { label: "3D Grid", path: "/grid", icon: Zap },
  { label: "Data input", path: "/data-input", icon: Database },
  { label: "About", path: "/about", icon: Info },
];

const pageNames: Record<string, string> = {
  "/": "Welcome",
  "/dashboard": "Dashboard",
  "/prediction": "Prediction",
  "/stability": "Grid stability",
  "/grid": "3D Grid",
  "/data-input": "Data input",
  "/about": "About GridSight",
};

export default function App() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { source, storageError } = useGridData();

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <NavLink className="brand" to="/" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark"><Zap size={21} fill="currentColor" /></span>
          <span>Grid<span className="brand-light">Sight</span><small>SMART ENERGY, CLEARER</small></span>
        </NavLink>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ label, path, icon: Icon, end }) => (
            <NavLink
              key={path}
              to={path}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {label === "Data input" && <span className="nav-new">NEW</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Activity size={17} /></div>
            <strong>Energy, in focus.</strong>
            <p>Make better decisions with a clearer view of demand.</p>
            <NavLink to="/about">How it works <ArrowUpRight size={14} /></NavLink>
          </div>
          <div className="profile-row"><div className="avatar">GS</div><span>GridSight demo<small>Local workspace</small></span><span className="online-dot" /></div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Toggle navigation" onClick={() => setMobileOpen(!mobileOpen)}><Menu size={20} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageNames[location.pathname] ?? "GridSight"}</strong></div>
          <nav className="top-navigation" aria-label="Page navigation">
            {navigation.map(({ label, path, end }) => <NavLink key={path} to={path} end={end} className={({ isActive }) => `top-nav-link${isActive ? " active" : ""}`}>{label}</NavLink>)}
          </nav>
          <div className="topbar-right">
            <span className={`source-pill ${source === "Your data" ? "source-custom" : ""}`}><span />{source}</span>
            <span className="topbar-date">{new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</span>
          </div>
        </header>
        {storageError && <div className="storage-warning" role="status"><strong>Storage issue:</strong> {storageError} Your changes are still available for this session.</div>}
        <main className="page-content">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/prediction" element={<PredictionPage />} />
            <Route path="/stability" element={<StabilityPage />} />
            <Route path="/grid" element={<GridPage />} />
            <Route path="/data-input" element={<DataInputPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <footer className="page-footer"><span>GridSight · Smart Grid Prediction</span><span>Educational estimates only — not for operating a real power grid.</span></footer>
        </main>
      </div>
    </div>
  );
}
