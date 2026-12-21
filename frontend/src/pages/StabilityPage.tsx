import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Activity, CheckCircle2, Download, FileUp, RotateCcw, ShieldCheck, Upload } from "lucide-react";
import GridLandscape from "../components/GridLandscape";
import {
  downloadCsv,
  predictGridStability,
  predictGridStabilityCsv,
  rowsToCsv,
} from "../services/api";
import type { StabilityCsvCell, StabilityValues } from "../types";

type StabilityStatus = "waiting" | "stable" | "unstable";
type FeatureKey = keyof StabilityValues;

const INITIAL_VALUES: StabilityValues = {
  tau1: 3,
  tau2: 3.1,
  tau3: 8.4,
  tau4: 9.8,
  p1: 3.8,
  p2: -0.8,
  p3: -1.3,
  p4: -1.7,
  g1: 0.65,
  g2: 0.86,
  g3: 0.89,
  g4: 0.96,
};

const GROUPS: Array<{
  title: string;
  fields: FeatureKey[];
  min: number;
  max: number;
  step: number;
}> = [
  { title: "Reaction time · τ", fields: ["tau1", "tau2", "tau3", "tau4"], min: 0.5, max: 10, step: 0.1 },
  { title: "Power · p", fields: ["p1", "p2", "p3", "p4"], min: -20, max: 20, step: 0.1 },
  { title: "Price elasticity · g", fields: ["g1", "g2", "g3", "g4"], min: 0.05, max: 1, step: 0.01 },
];

const FEATURE_COLUMNS: FeatureKey[] = [
  "tau1", "tau2", "tau3", "tau4",
  "p1", "p2", "p3", "p4",
  "g1", "g2", "g3", "g4",
];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The stability prediction could not be completed.";
}

export default function StabilityPage() {
  const [values, setValues] = useState<StabilityValues>(INITIAL_VALUES);
  const [status, setStatus] = useState<StabilityStatus>("waiting");
  const [message, setMessage] = useState("Submit grid conditions to see a stability prediction.");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [csvRows, setCsvRows] = useState<Array<Record<string, StabilityCsvCell>>>([]);
  const [csvMessage, setCsvMessage] = useState("");
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const updateValue = (name: FeatureKey, value: string) => {
    setValues((current) => ({ ...current, [name]: Number(value) }));
    setStatus("waiting");
    setMessage("Grid conditions changed. Submit to run a new prediction.");
  };

  const predict = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setStatus("waiting");
    setMessage("Submitting grid conditions to the stability model…");
    try {
      const result = await predictGridStability(values);
      setStatus(result.prediction);
      setMessage(
        result.prediction === "unstable"
          ? "The trained SVC model classified this configuration as unstable."
          : "The trained SVC model classified this configuration as stable.",
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const selectFile = (selected?: File) => {
    setFileError("");
    setCsvMessage("");
    setCsvRows([]);
    if (!selected) {
      setFile(null);
      return;
    }
    if (!selected.name.toLowerCase().endsWith(".csv") && selected.type !== "text/csv") {
      setFileError("Choose a CSV file.");
      setFile(null);
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setFileError("File is too large. The maximum size is 5 MB.");
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const onFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    selectFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const predictCsv = async () => {
    if (!file) {
      setCsvMessage("Choose a CSV file first.");
      return;
    }
    setBusy(true);
    setCsvMessage("Predicting grid stability for CSV rows…");
    setCsvRows([]);
    try {
      const result = await predictGridStabilityCsv(file);
      setCsvRows(result.predictions);
      setCsvMessage(`${result.row_count} row${result.row_count === 1 ? "" : "s"} predicted successfully.`);
    } catch (error) {
      setCsvMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setValues(INITIAL_VALUES);
    setStatus("waiting");
    setMessage("Submit grid conditions to see a stability prediction.");
  };

  const template = [INITIAL_VALUES];
  const resultHeaders = csvRows.length
    ? [
        "prediction",
        "prediction_code",
        ...Object.keys(csvRows[0]).filter((key) => key !== "prediction" && key !== "prediction_code"),
      ]
    : [];

  return (
    <div className="stability-page">
      <div className="page-title-row">
        <div><span className="eyebrow-small">UCI DATASET 471 · SVC MODEL</span><h1>Grid stability</h1><p>Predict whether a grid configuration is stable from its τ, p, and g operating parameters.</p></div>
        <span className="model-pill"><span /> STABILITY MODEL API</span>
      </div>

      <section className="stability-layout">
        <article className="panel stability-form-panel">
          <div className="panel-heading"><div><h2>Grid conditions</h2><p>Enter all 12 operating parameters.</p></div><button className="table-icon" title="Reset values" aria-label="Reset values" type="button" onClick={reset}><RotateCcw size={14} /></button></div>
          <form onSubmit={predict}>
            <div className="stability-groups">
              {GROUPS.map((group) => <fieldset className="stability-group" key={group.title}>
                <legend>{group.title}</legend>
                <div className="stability-fields">
                  {group.fields.map((name) => <label className="stability-field" htmlFor={`stability-${name}`} key={name}>
                    <span>{name}</span>
                    <input
                      id={`stability-${name}`}
                      type="number"
                      name={name}
                      required
                      min={group.min}
                      max={group.max}
                      step={group.step}
                      value={values[name]}
                      onChange={(event) => updateValue(name, event.target.value)}
                    />
                  </label>)}
                </div>
              </fieldset>)}
            </div>
            <button className="button-primary-sm stability-submit" type="submit" disabled={busy}>
              <ShieldCheck size={15} />{busy ? "Predicting…" : "Predict stability"}
            </button>
          </form>
        </article>

        <article className="panel stability-result-panel">
          <div className="panel-heading"><div><h2>Network state</h2><p>Model prediction and conceptual grid view.</p></div><span className={`stability-badge ${status}`}>{status}</span></div>
          <div className="stability-scene"><GridLandscape compact highLoad={status === "unstable"} /></div>
          <div className={`stability-message ${status}`} role="status">{status === "stable" ? <CheckCircle2 size={16} /> : <Activity size={16} />}{message}</div>
          <p className="stability-disclaimer">Educational model output — not for operating a real power grid.</p>
        </article>
      </section>

      <section className="panel stability-upload-panel">
        <div className="panel-heading"><div><h2>Batch stability prediction</h2><p>Upload a CSV with the same 12 feature columns; predictions are returned for every row.</p></div><span className="step-count">CSV · MAX 5 MB</span></div>
        <div
          className={`stability-dropzone ${dragging ? "drag-active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => fileInput.current?.click()}
          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") fileInput.current?.click(); }}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files[0]); }}
        >
          <input ref={fileInput} className="visually-hidden" type="file" accept=".csv,text/csv" aria-hidden="true" tabIndex={-1} onClick={(event) => event.stopPropagation()} onChange={onFileSelect} />
          <span className="drop-icon"><FileUp size={19} /></span>
          <strong>{file?.name ?? "Choose a stability CSV or drop it here"}</strong>
          <small>Required feature columns: <code>{FEATURE_COLUMNS.join(", ")}</code></small>
        </div>
        {fileError && <p className="upload-error" role="alert">{fileError}</p>}
        <div className="stability-csv-actions">
          <button className="button-secondary" type="button" onClick={() => downloadCsv(rowsToCsv(template), "grid_stability_template.csv")}><Download size={14} /> Download template</button>
          <button className="button-primary-sm" type="button" onClick={predictCsv} disabled={busy}><Upload size={14} />{busy ? "Working…" : "Predict CSV"}</button>
        </div>
        {csvMessage && <p className="csv-status-message" role="status">{csvMessage}</p>}
        {csvRows.length > 0 && <>
          <div className="table-scroll stability-results-table">
            <table className="data-table"><thead><tr>{resultHeaders.map((header) => <th key={header}>{header}</th>)}</tr></thead>
              <tbody>{csvRows.slice(0, 20).map((row, index) => <tr key={`${index}-${row.prediction_code}`}>
                {resultHeaders.map((header) => <td key={header}>{row[header] ?? ""}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
          {csvRows.length > 20 && <p className="table-footnote">Showing the first 20 rows; the download contains all {csvRows.length} predictions.</p>}
          <button className="button-secondary stability-download" type="button" onClick={() => downloadCsv(rowsToCsv(csvRows), "grid_stability_predictions.csv")}><Download size={14} /> Download all predictions</button>
        </>}
      </section>
    </div>
  );
}
