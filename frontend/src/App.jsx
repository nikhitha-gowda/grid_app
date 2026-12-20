import { useRef, useState } from "react";
import GridScene from "./GridScene.jsx";

const initialValues = {
  tau1: 3.0,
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

const fieldGroups = [
  { title: "Reaction time", fields: ["tau1", "tau2", "tau3", "tau4"], step: 0.1, min: 0.5, max: 10 },
  { title: "Power", fields: ["p1", "p2", "p3", "p4"], step: 0.1, min: -20, max: 20 },
  { title: "Price elasticity", fields: ["g1", "g2", "g3", "g4"], step: 0.01, min: 0.05, max: 1 },
];

function downloadCsv(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escapeValue = (value) => {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const csv = [
    headers.map(escapeValue).join(","),
    ...rows.map((row) => headers.map((header) => escapeValue(row[header])).join(",")),
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

async function readApiResponse(response, fallbackMessage) {
  const body = await response.text();
  let result;
  try {
    result = JSON.parse(body);
  } catch {
    if (!response.ok) {
      throw new Error(body.trim() || `${fallbackMessage} (HTTP ${response.status}).`);
    }
    throw new Error(`The server returned an invalid response (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(
      typeof result?.detail === "string"
        ? result.detail
        : body || `${fallbackMessage} (HTTP ${response.status}).`,
    );
  }
  return result;
}

export default function App() {
  const [values, setValues] = useState(initialValues);
  const [status, setStatus] = useState("waiting");
  const [message, setMessage] = useState("Submit grid conditions to see a prediction.");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [csvRows, setCsvRows] = useState([]);
  const [csvMessage, setCsvMessage] = useState("");
  const formRef = useRef(null);

  const updateValue = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
  };

  const predict = async (event) => {
    event.preventDefault();
    setBusy(true);
    setStatus("waiting");
    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          Object.fromEntries(
            Object.entries(values).map(([name, value]) => [name, Number(value)]),
          ),
        ),
      });
      const result = await readApiResponse(response, "Prediction failed.");
      setStatus(result.prediction);
      setMessage(
        result.prediction === "unstable"
          ? "The model classified this configuration as unstable."
          : "The model classified this configuration as stable.",
      );
    } catch (error) {
      setStatus("waiting");
      setMessage(error.message || "Unable to connect to the API.");
    } finally {
      setBusy(false);
    }
  };

  const uploadCsv = async () => {
    if (!file) {
      setCsvMessage("Choose a CSV file first.");
      return;
    }
    setBusy(true);
    setCsvMessage("Predicting rows…");
    setCsvRows([]);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/predict-csv", { method: "POST", body: formData });
      const result = await readApiResponse(response, "CSV prediction failed.");
      setCsvRows(result.predictions);
      setCsvMessage(`${result.row_count} rows predicted successfully.`);
    } catch (error) {
      setCsvMessage(error.message || "Unable to process the CSV.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setValues(initialValues);
    setStatus("waiting");
    setMessage("Submit grid conditions to see a prediction.");
    formRef.current?.reset();
  };

  const setSelectedFile = (selected) => {
    const nextFile = selected?.[0] ?? null;
    setFile(nextFile);
    setCsvRows([]);
    setCsvMessage("");
  };

  const templateRows = [{
    ...initialValues,
    p1: 3.8,
  }];

  return (
    <main className="shell">
      <header className="hero-card">
        <div>
          <p className="eyebrow">UCI DATASET 471 · LIVE MODEL</p>
          <h1>Smart Grid Stability</h1>
          <p className="subtitle">
            Enter operating conditions or upload a CSV to predict grid stability.
          </p>
        </div>
        <div className="status-pill"><span /> SVC Model Ready</div>
      </header>

      <section className="layout">
        <article className="glass-card input-card">
          <div className="card-heading">
            <div>
              <p className="step">01 · MANUAL INPUT</p>
              <h2>Grid conditions</h2>
            </div>
            <button className="icon-button" onClick={reset} type="button" title="Reset values">
              ↻
            </button>
          </div>
          <form onSubmit={predict} ref={formRef}>
            <div className="groups">
              {fieldGroups.map((group) => (
                <fieldset key={group.title}>
                  <legend>{group.title}</legend>
                  <div className="field-grid">
                    {group.fields.map((name) => (
                      <label className="field" htmlFor={name} key={name}>
                        <span>{name}</span>
                        <input
                          id={name}
                          max={group.max}
                          min={group.min}
                          name={name}
                          onChange={(event) => updateValue(name, event.target.value)}
                          required
                          step={group.step}
                          type="number"
                          value={values[name]}
                        />
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <button className="predict-button" disabled={busy} type="submit">
              <span>{busy ? "Working…" : "Predict stability"}</span><b>→</b>
            </button>
          </form>
        </article>

        <article className="glass-card visual-card">
          <div className="card-heading">
            <div>
              <p className="step">02 · THREE.JS VISUALIZATION</p>
              <h2>Network state</h2>
            </div>
            <span className={`result-badge ${status}`}>{status.toUpperCase()}</span>
          </div>
          <GridScene status={status} />
          <p className="result-text" aria-live="polite">{message}</p>
        </article>
      </section>

      <section className="glass-card upload-card">
        <div className="card-heading">
          <div>
            <p className="step">03 · BATCH PREDICT</p>
            <h2>Upload a CSV file</h2>
          </div>
        </div>
        <label
          className="dropzone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            setSelectedFile(event.dataTransfer.files);
          }}
        >
          <input
            accept=".csv,text/csv"
            onChange={(event) => setSelectedFile(event.target.files)}
            type="file"
          />
          <span className="upload-icon">↑</span>
          <strong>{file?.name || "Choose CSV or drag it here"}</strong>
          <small>Required columns: tau1–tau4, p1–p4, g1–g4</small>
        </label>
        <div className="csv-actions">
          <button
            className="secondary-button"
            onClick={() => downloadCsv(templateRows, "grid_template.csv")}
            type="button"
          >
            Download template
          </button>
          <button className="predict-button compact" disabled={busy} onClick={uploadCsv} type="button">
            Predict CSV
          </button>
        </div>
        {csvMessage && <p className="csv-message" aria-live="polite">{csvMessage}</p>}
        {csvRows.length > 0 && (
          <>
            <div className="csv-table-wrap">
              <table>
                <thead>
                  <tr>
                    {["prediction", "prediction_code", ...Object.keys(csvRows[0]).filter(
                      (key) => key !== "prediction" && key !== "prediction_code",
                    )].map((heading) => <th key={heading}>{heading}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {csvRows.slice(0, 20).map((row, index) => (
                    <tr key={`${index}-${row.prediction_code}`}>
                      {["prediction", "prediction_code", ...Object.keys(row).filter(
                        (key) => key !== "prediction" && key !== "prediction_code",
                      )].map((key) => <td key={key}>{row[key]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {csvRows.length > 20 && <p className="table-note">Showing the first 20 rows.</p>}
            <button
              className="secondary-button download-results"
              onClick={() => downloadCsv(csvRows, "grid_predictions.csv")}
              type="button"
            >
              Download all predictions
            </button>
          </>
        )}
      </section>
      <footer>Educational demonstration · Not for operating a real power grid.</footer>
    </main>
  );
}
