import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileUp,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useGridData } from "../context/DataContext";
import { downloadCsv, parseCsv, REQUIRED_COLUMNS, rowsToCsv, validateRecord } from "../services/api";
import type { CsvPreview, GridRecord, GridRecordInput } from "../types";

type FormFields = Omit<GridRecordInput, "hour" | "load_mw" | "temperature" | "humidity" | "solar_mw" | "wind_mw"> & {
  hour: string;
  load_mw: string;
  temperature: string;
  humidity: string;
  solar_mw: string;
  wind_mw: string;
};

const EMPTY_FIELDS: FormFields = {
  date: "",
  hour: "",
  region: "",
  load_mw: "",
  temperature: "",
  humidity: "",
  solar_mw: "",
  wind_mw: "",
};

const FORM_FIELDS: Array<{
  key: keyof FormFields;
  label: string;
  type: "date" | "number" | "text";
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}> = [
  { key: "date", label: "Date", type: "date" },
  { key: "hour", label: "Hour", type: "number", min: 0, max: 23, step: 1, unit: "0–23" },
  { key: "region", label: "Region", type: "text" },
  { key: "load_mw", label: "Load", type: "number", min: 0, max: 10_000_000, step: 0.1, unit: "MW" },
  { key: "temperature", label: "Temperature", type: "number", min: -80, max: 80, step: 0.1, unit: "°C" },
  { key: "humidity", label: "Humidity", type: "number", min: 0, max: 100, step: 0.1, unit: "%" },
  { key: "solar_mw", label: "Solar output", type: "number", min: 0, max: 10_000_000, step: 0.1, unit: "MW" },
  { key: "wind_mw", label: "Wind output", type: "number", min: 0, max: 10_000_000, step: 0.1, unit: "MW" },
];

function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function fieldsFromRecord(record: GridRecord): FormFields {
  return {
    ...record,
    hour: String(record.hour),
    load_mw: String(record.load_mw),
    temperature: String(record.temperature),
    humidity: String(record.humidity),
    solar_mw: String(record.solar_mw),
    wind_mw: String(record.wind_mw),
  };
}

function csvColumns(record: GridRecord): Record<string, string | number> {
  return Object.fromEntries(REQUIRED_COLUMNS.map((column) => [column, record[column]]));
}

export default function DataInputPage() {
  const { records, replaceRecords, resetToDemo, source } = useGridData();
  const [values, setValues] = useState<FormFields>({ ...EMPTY_FIELDS, date: today() });
  const [errors, setErrors] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [fileName, setFileName] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const previewRows = useMemo(() => {
    if (!preview) return [];
    const invalid = new Map(preview.invalidRows.map((row) => [row.rowNumber, row]));
    const valid = new Map<number, GridRecord>();
    let validIndex = 0;
    for (let rowNumber = 2; rowNumber <= preview.validRows.length + preview.invalidRows.length + 1; rowNumber += 1) {
      if (!invalid.has(rowNumber) && validIndex < preview.validRows.length) {
        valid.set(rowNumber, preview.validRows[validIndex]);
        validIndex += 1;
      }
    }
    return Array.from({ length: preview.validRows.length + preview.invalidRows.length }, (_, index) => {
      const rowNumber = index + 2;
      return { rowNumber, invalid: invalid.get(rowNumber), valid: valid.get(rowNumber) };
    });
  }, [preview]);

  const setField = (key: keyof FormFields, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors([]);
  };

  const saveEntry = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = {
      ...values,
      hour: values.hour === "" ? "" : Number(values.hour),
      load_mw: values.load_mw === "" ? "" : Number(values.load_mw),
      temperature: values.temperature === "" ? "" : Number(values.temperature),
      humidity: values.humidity === "" ? "" : Number(values.humidity),
      solar_mw: values.solar_mw === "" ? "" : Number(values.solar_mw),
      wind_mw: values.wind_mw === "" ? "" : Number(values.wind_mw),
      id: editingId ?? undefined,
    };
    const result = validateRecord(input);
    if (!result.record) {
      setErrors(result.errors);
      return;
    }
    const next = editingId
      ? records.map((record) => (record.id === editingId ? result.record! : record))
      : [result.record, ...records];
    replaceRecords(next);
    setValues({ ...EMPTY_FIELDS, date: today() });
    setEditingId(null);
    setErrors([]);
    setNotice(editingId ? "Observation updated." : "Observation added.");
  };

  const editEntry = (record: GridRecord) => {
    setEditingId(record.id);
    setValues(fieldsFromRecord(record));
    setErrors([]);
    setNotice("");
    document.getElementById("manual-entry")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const removeEntry = (id: string) => {
    replaceRecords(records.filter((record) => record.id !== id));
    if (editingId === id) cancelEdit();
    setNotice("Observation deleted.");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setValues({ ...EMPTY_FIELDS, date: today() });
    setErrors([]);
  };

  const acceptFile = async (file?: File) => {
    setUploadError("");
    setPreview(null);
    setNotice("");
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setUploadError("Choose a CSV file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("File is too large. The maximum size is 5 MB.");
      return;
    }
    try {
      const result = parseCsv(await file.text());
      setPreview(result);
      setFileName(file.name);
      if (result.validRows.length === 0 && result.invalidRows.length === 0) {
        setUploadError("This CSV has no data rows to preview.");
      }
    } catch (error) {
      setUploadError(error instanceof Error ? `Could not read the file: ${error.message}` : "Could not read this file.");
    }
  };

  const onFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    void acceptFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const importValidRows = () => {
    if (!preview?.validRows.length) return;
    replaceRecords([...preview.validRows, ...records]);
    setNotice(`Imported ${preview.validRows.length} valid observation${preview.validRows.length === 1 ? "" : "s"}.`);
    setPreview(null);
    setFileName("");
  };

  const restoreDemoData = () => {
    resetToDemo();
    setPreview(null);
    setFileName("");
    setUploadError("");
    setNotice("Demo data restored.");
    if (editingId) cancelEdit();
  };

  const downloadSample = () => {
    const sample = [
      { date: today(), hour: 9, region: "North", load_mw: 412.5, temperature: 18.4, humidity: 53, solar_mw: 74.2, wind_mw: 42.8 },
      { date: today(), hour: 10, region: "North", load_mw: 436.1, temperature: 19.2, humidity: 50, solar_mw: 86.7, wind_mw: 40.1 },
    ];
    downloadCsv(rowsToCsv(sample), "gridsight-sample.csv");
  };

  const downloadCurrentData = () => {
    downloadCsv(rowsToCsv(records.map(csvColumns)), "gridsight-data.csv");
  };

  const fieldError = (label: string) => errors.find((error) => error.toLowerCase().startsWith(label.toLowerCase()));
  const sortedRecords = [...records].sort((a, b) => b.date.localeCompare(a.date) || b.hour - a.hour);

  return (
    <div className="data-page">
      <div className="page-title-row">
        <div><span className="eyebrow-small">YOUR WORKSPACE</span><h1>Data input</h1><p>Add observations by hand or upload a CSV. Changes flow through every page.</p></div>
        <div className="title-actions"><span className={`source-pill ${source === "Your data" ? "source-custom" : ""}`}><span />{source}</span><button className="button-secondary" type="button" onClick={restoreDemoData}><RotateCcw size={14} /> Reset to demo data</button></div>
      </div>

      <section id="manual-entry" className="panel manual-panel">
        <div className="panel-heading"><div><h2>{editingId ? "Edit observation" : "Manual entry"}</h2><p>All eight fields are required. Load and generation are measured in MW.</p></div><span className="step-count">01 / ENTER</span></div>
        <form className="record-form" onSubmit={saveEntry} noValidate>
          {FORM_FIELDS.map((field) => {
            const error = fieldError(field.label);
            return (
              <label className="input-field" key={field.key}>
                <span>{field.label} {field.unit && <small>{field.unit}</small>}</span>
                <input
                  type={field.type}
                  value={values[field.key] ?? ""}
                  required
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  maxLength={field.type === "text" ? 80 : undefined}
                  placeholder={field.type === "text" ? "e.g. North" : undefined}
                  onChange={(event) => setField(field.key, event.target.value)}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${field.key}-error` : undefined}
                />
                {error && <span className="field-error" id={`${field.key}-error`}>{error}</span>}
              </label>
            );
          })}
          <div className="form-actions">
            {editingId && <button className="button-secondary" type="button" onClick={cancelEdit}><X size={14} /> Cancel edit</button>}
            <button className="button-primary-sm" type="submit">{editingId ? <Pencil size={14} /> : <Plus size={15} />}{editingId ? "Save changes" : "Add observation"}</button>
          </div>
        </form>
        {notice && <p className="inline-notice" role="status"><CheckCircle2 size={14} />{notice}</p>}
      </section>

      <section className="panel upload-panel">
        <div className="panel-heading"><div><h2>Upload a CSV</h2><p>Drop a file here or choose one from your device. Maximum file size: 5 MB.</p></div><span className="step-count">02 / IMPORT</span></div>
        <div
          className={`dropzone ${dragging ? "dropzone-active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => fileInput.current?.click()}
          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") fileInput.current?.click(); }}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); void acceptFile(event.dataTransfer.files[0]); }}
        >
          <input ref={fileInput} type="file" accept=".csv,text/csv" className="visually-hidden" aria-hidden="true" tabIndex={-1} onClick={(event) => event.stopPropagation()} onChange={onFileSelect} />
          <span className="drop-icon"><FileUp size={21} /></span>
          <strong>{fileName || "Drop your CSV file here"}</strong>
          <small>or <span>browse files</span> · CSV up to 5 MB</small>
        </div>
        {uploadError && <p className="upload-error" role="alert"><AlertCircle size={14} />{uploadError}</p>}
        <div className="upload-controls">
          <div className="column-hint">Required columns: <code>{REQUIRED_COLUMNS.join(", ")}</code></div>
          <button className="button-secondary" type="button" onClick={downloadSample}><Download size={14} /> Download sample CSV</button>
        </div>
        {preview && <div className="preview-section">
          <div className="preview-heading">
            <div><h3>Import preview</h3><p><strong className="valid-count">{preview.validRows.length} valid</strong><span> · </span><strong className={preview.invalidRows.length ? "invalid-count" : ""}>{preview.invalidRows.length} invalid</strong> rows</p></div>
            <button className="button-primary-sm" type="button" disabled={!preview.validRows.length} onClick={importValidRows}><Upload size={14} /> Import {preview.validRows.length} valid rows</button>
          </div>
          {preview.missingColumns.length > 0 && <p className="upload-error"><AlertCircle size={14} />Missing required columns: {preview.missingColumns.join(", ")}</p>}
          <div className="table-scroll preview-scroll">
            <table className="data-table preview-table"><thead><tr><th>Row</th>{REQUIRED_COLUMNS.map((column) => <th key={column}>{column}</th>)}<th>Status / reason</th></tr></thead>
              <tbody>{previewRows.slice(0, 100).map((row) => {
                const invalid = row.invalid;
                const values = invalid?.values ?? (row.valid ? csvColumns(row.valid) : {});
                return <tr className={invalid ? "row-invalid" : "row-valid"} key={row.rowNumber}>
                  <td>{row.rowNumber}</td>{REQUIRED_COLUMNS.map((column) => <td key={column}>{values[column] ?? "—"}</td>)}
                  <td>{invalid ? <span className="reason-text"><AlertCircle size={12} />{invalid.reason}</span> : <span className="valid-label"><CheckCircle2 size={12} /> Valid</span>}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          {previewRows.length > 100 && <p className="table-footnote">Showing first 100 rows in the preview. All valid rows will be imported.</p>}
        </div>}
      </section>

      <section className="panel records-panel">
        <div className="panel-heading records-heading"><div><h2>Observations <span className="count-badge">{records.length}</span></h2><p>Review and manage the data used across GridSight.</p></div><button className="button-secondary" type="button" onClick={downloadCurrentData} disabled={!records.length}><Download size={14} /> Export data</button></div>
        <div className="table-scroll">
          <table className="data-table"><thead><tr><th>Date</th><th>Hour</th><th>Region</th><th>Load (MW)</th><th>Temp (°C)</th><th>Humidity</th><th>Solar (MW)</th><th>Wind (MW)</th><th>Actions</th></tr></thead>
            <tbody>{sortedRecords.slice(0, 50).map((record) => <tr key={record.id}>
              <td>{record.date}</td><td>{String(record.hour).padStart(2, "0")}:00</td><td><span className="region-tag">{record.region}</span></td><td>{record.load_mw.toLocaleString()}</td><td>{record.temperature}</td><td>{record.humidity}%</td><td>{record.solar_mw.toLocaleString()}</td><td>{record.wind_mw.toLocaleString()}</td>
              <td><div className="row-actions"><button className="table-icon" title="Edit observation" aria-label={`Edit ${record.region} at ${record.hour}:00 on ${record.date}`} onClick={() => editEntry(record)}><Pencil size={13} /></button><button className="table-icon delete-icon" title="Delete observation" aria-label={`Delete ${record.region} at ${record.hour}:00 on ${record.date}`} onClick={() => removeEntry(record.id)}><Trash2 size={13} /></button></div></td>
            </tr>)}</tbody>
          </table>
          {records.length === 0 && <div className="empty-table">No observations yet. Add one above or upload a CSV.</div>}
        </div>
        {records.length > 50 && <p className="table-footnote">Showing the 50 most recent observations. Export data to download all {records.length} rows.</p>}
      </section>
    </div>
  );
}
