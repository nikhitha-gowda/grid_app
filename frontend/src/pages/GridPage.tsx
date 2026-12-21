import { useMemo } from "react";
import GridLandscape from "../components/GridLandscape";
import { useGridData } from "../context/DataContext";

export default function GridPage() {
  const { records, source } = useGridData();
  const latest = useMemo(() => [...records].sort((a, b) => b.date.localeCompare(a.date) || b.hour - a.hour)[0], [records]);
  const regionRecords = latest ? records.filter((record) => record.region === latest.region) : [];
  const average = regionRecords.length ? regionRecords.reduce((sum, record) => sum + record.load_mw, 0) / regionRecords.length : 0;
  const highLoad = Boolean(latest && average && latest.load_mw > average * 1.15);

  return (
    <div className="grid-page">
      <div className="page-title-row">
        <div><span className="eyebrow-small">NETWORK EXPLORER · {source.toUpperCase()}</span><h1>3D Grid</h1><p>A conceptual view of the assets behind a connected energy system.</p></div>
        <span className="scene-instruction">Drag to rotate <span>·</span> Scroll to zoom <span>·</span> Click an asset</span>
      </div>
      <section className="panel scene-panel">
        <GridLandscape highLoad={highLoad} />
        <div className="scene-footnote"><span><i className={highLoad ? "legend-orange" : "legend-green"} />{highLoad ? "Elevated relative load" : "Normal relative load"}</span><small>Interactive conceptual model · assets not to scale</small></div>
      </section>
    </div>
  );
}
