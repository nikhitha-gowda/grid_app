import Papa from "papaparse";
import type {
  CsvPreview,
  ForecastRecord,
  GridRecord,
  StabilityCsvResult,
  StabilityPrediction,
  StabilityValues,
} from "../types";

export const STORAGE_KEY = "gridsight-data-v1";
export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
export const REQUIRED_COLUMNS = [
  "date",
  "hour",
  "region",
  "load_mw",
  "temperature",
  "humidity",
  "solar_mw",
  "wind_mw",
] as const;

export function getApiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function readApiResponse(response: Response, fallbackMessage: string): Promise<unknown> {
  const body = await response.text();
  let result: unknown;
  try {
    result = JSON.parse(body);
  } catch {
    if (!response.ok) throw new Error(body.trim() || `${fallbackMessage} (HTTP ${response.status}).`);
    throw new Error(`The server returned an invalid response (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const detail =
      typeof result === "object" &&
      result !== null &&
      "detail" in result &&
      typeof result.detail === "string"
        ? result.detail
        : body;
    throw new Error(detail || `${fallbackMessage} (HTTP ${response.status}).`);
  }
  return result;
}

function isStabilityPrediction(value: unknown): value is StabilityPrediction {
  return (
    typeof value === "object" &&
    value !== null &&
    "prediction" in value &&
    (value.prediction === "stable" || value.prediction === "unstable") &&
    "prediction_code" in value &&
    (value.prediction_code === 0 || value.prediction_code === 1)
  );
}

function isStabilityCsvResult(value: unknown): value is StabilityCsvResult {
  if (
    typeof value !== "object" ||
    value === null ||
    !("row_count" in value) ||
    typeof value.row_count !== "number" ||
    !("predictions" in value) ||
    !Array.isArray(value.predictions)
  ) {
    return false;
  }
  return value.predictions.every(
    (row) =>
      typeof row === "object" &&
      row !== null &&
      Object.values(row).every(
        (field) =>
          field === null ||
          typeof field === "string" ||
          typeof field === "number" ||
          typeof field === "boolean",
      ),
  );
}

export async function predictGridStability(values: StabilityValues): Promise<StabilityPrediction> {
  const response = await fetch("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  const result = await readApiResponse(response, "Stability prediction failed.");
  if (!isStabilityPrediction(result)) {
    throw new Error("The server returned an invalid stability prediction.");
  }
  return result;
}

export async function predictGridStabilityCsv(file: File): Promise<StabilityCsvResult> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/predict-csv", { method: "POST", body: formData });
  const result = await readApiResponse(response, "CSV stability prediction failed.");
  if (!isStabilityCsvResult(result)) {
    throw new Error("The server returned an invalid CSV prediction response.");
  }
  return result;
}

const REGIONS = ["North", "Central", "South"];
const DAY_MS = 24 * 60 * 60 * 1000;

function localDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDemoData(): GridRecord[] {
  const today = new Date();
  const records: GridRecord[] = [];

  for (let dayOffset = 6; dayOffset >= 0; dayOffset -= 1) {
    const date = localDate(new Date(today.getTime() - dayOffset * DAY_MS));
    for (const [regionIndex, region] of REGIONS.entries()) {
      for (let hour = 0; hour < 24; hour += 1) {
        const morningPeak = Math.exp(-((hour - 9) ** 2) / 18) * 0.18;
        const eveningPeak = Math.exp(-((hour - 19) ** 2) / 22) * 0.3;
        const daytimeSolar = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
        const baseLoad = [420, 570, 360][regionIndex];
        const dailyVariation = Math.sin((dayOffset / 7) * Math.PI) * 0.025;
        const load = baseLoad * (0.66 + morningPeak + eveningPeak + dailyVariation);
        const temperature = 14 + 11 * daytimeSolar + regionIndex * 1.8;

        records.push({
          id: `demo-${dayOffset}-${regionIndex}-${hour}`,
          date,
          hour,
          region,
          load_mw: Math.round(load),
          temperature: Math.round(temperature * 10) / 10,
          humidity: Math.round(72 - daytimeSolar * 24 + regionIndex * 2),
          solar_mw: Math.round(daytimeSolar * [105, 150, 88][regionIndex]),
          wind_mw: Math.round(
            [52, 74, 45][regionIndex] * (0.76 + 0.18 * Math.sin(hour / 3 + regionIndex)),
          ),
        });
      }
    }
  }
  return records;
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function numericValue(value: unknown): number | undefined {
  if (value === "" || value === null || value === undefined) return undefined;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function validateRecord(input: unknown): {
  record?: GridRecord;
  errors: string[];
} {
  const errors: string[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { errors: ["Observation must be an object."] };
  }
  const values = input as Record<string, unknown>;
  if (!validDate(values.date)) errors.push("Date must be a valid YYYY-MM-DD date.");

  const hour = numericValue(values.hour);
  if (hour === undefined || !Number.isInteger(hour) || hour < 0 || hour > 23) {
    errors.push("Hour must be a whole number from 0 to 23.");
  }

  const region = typeof values.region === "string" ? values.region.trim() : "";
  if (!region) errors.push("Region is required.");
  else if (region.length > 80) errors.push("Region must be 80 characters or fewer.");

  const ranges = [
    ["load_mw", "Load", 0, 10_000_000],
    ["temperature", "Temperature", -80, 80],
    ["humidity", "Humidity", 0, 100],
    ["solar_mw", "Solar output", 0, 10_000_000],
    ["wind_mw", "Wind output", 0, 10_000_000],
  ] as const;

  const numbers = {} as Record<(typeof ranges)[number][0], number>;
  for (const [key, label, min, max] of ranges) {
    const number = numericValue(values[key]);
    if (number === undefined) errors.push(`${label} must be a valid number.`);
    else if (number < min || number > max) {
      errors.push(`${label} must be between ${min} and ${max}${key === "temperature" ? " °C" : ""}.`);
    } else numbers[key] = number;
  }

  if (errors.length || !validDate(values.date) || hour === undefined || !region) {
    return { errors };
  }

  return {
    record: {
      id: typeof values.id === "string" && values.id ? values.id : crypto.randomUUID(),
      date: values.date,
      hour,
      region,
      ...numbers,
    },
    errors: [],
  };
}

export function parseCsv(text: string): CsvPreview {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim().toLowerCase(),
  });
  const headers = parsed.meta.fields ?? [];
  const missingColumns = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  const validRows: GridRecord[] = [];
  const invalidRows = parsed.data.map((values, index) => {
    const rowNumber = index + 2;
    const parseErrors = parsed.errors
      .filter((error) => error.row === index)
      .map((error) => `${error.code}: ${error.message}`);
    if (missingColumns.length) {
      return {
        rowNumber,
        values,
        reason: [`Missing required columns: ${missingColumns.join(", ")}.`, ...parseErrors].join(" "),
      };
    }
    const { record, errors } = validateRecord(values);
    if (record && !parseErrors.length) validRows.push(record);
    return { rowNumber, values, reason: [...errors, ...parseErrors].join(" ") };
  });

  return {
    validRows,
    invalidRows: invalidRows.filter((row) => row.reason),
    missingColumns,
  };
}

export function getForecast(
  records: GridRecord[],
  region: string,
  date: string,
  temperature: number,
  options: { humidity?: number; dayType?: "all" | "weekday" | "weekend" } = {},
): ForecastRecord[] {
  const regionRecords = records.filter((record) => {
    if (record.region !== region) return false;
    if (!options.dayType || options.dayType === "all") return true;
    const weekday = new Date(`${record.date}T00:00:00`).getDay();
    return options.dayType === "weekend" ? weekday === 0 || weekday === 6 : weekday > 0 && weekday < 6;
  });
  const hourGroups = Array.from({ length: 24 }, (_, hour) =>
    regionRecords.filter((record) => record.hour === hour),
  );
  const samples = regionRecords.length;

  if (samples < 6 || hourGroups.filter((group) => group.length > 0).length < 4) return [];

  const regionTemperature =
    regionRecords.reduce((sum, record) => sum + record.temperature, 0) / samples;
  const regionHumidity =
    regionRecords.reduce((sum, record) => sum + record.humidity, 0) / samples;
  const temperatureFactor = Math.max(
    0.7,
    Math.min(
      1.3,
      1 +
        (temperature - regionTemperature) * 0.003 +
        ((options.humidity ?? regionHumidity) - regionHumidity) * 0.0005,
    ),
  );

  return hourGroups.map((group, hour) => {
    const average = group.length
      ? group.reduce((sum, record) => sum + record.load_mw, 0) / group.length
      : regionRecords.reduce((sum, record) => sum + record.load_mw, 0) / samples;
    const estimate = Math.round(average * temperatureFactor);
    return {
      date,
      hour,
      region,
      predicted_load_mw: estimate,
      lower_mw: Math.round(estimate * 0.92),
      upper_mw: Math.round(estimate * 1.08),
      kind: "estimate",
    };
  });
}

export function saveRecords(records: GridRecord[]): string | null {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Browser storage is unavailable.";
  }
}

export function loadRecords(): { records?: GridRecord[]; error?: string } {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return {};
    const decoded: unknown = JSON.parse(saved);
    if (!Array.isArray(decoded)) throw new Error("Saved data has an invalid format.");
    const records: GridRecord[] = [];
    for (const row of decoded) {
      const { record, errors } = validateRecord(row);
      if (!record) throw new Error(`Saved data could not be loaded: ${errors.join(" ")}`);
      records.push(record);
    }
    return { records };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Browser storage is unavailable.",
    };
  }
}

export function removeSavedRecords(): string | null {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Browser storage is unavailable.";
  }
}

export function rowsToCsv(rows: Array<Record<string, string | number | boolean | null>>): string {
  return Papa.unparse(rows, { columns: Object.keys(rows[0] ?? {}) });
}

export function downloadCsv(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
