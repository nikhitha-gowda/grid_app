export type GridRecord = {
  id: string;
  date: string;
  hour: number;
  region: string;
  load_mw: number;
  temperature: number;
  humidity: number;
  solar_mw: number;
  wind_mw: number;
};

export type GridRecordInput = Omit<GridRecord, "id"> & { id?: string };

export type ForecastRecord = {
  date: string;
  hour: number;
  region: string;
  predicted_load_mw: number;
  lower_mw: number;
  upper_mw: number;
  kind: "estimate";
};

export type InvalidCsvRow = {
  rowNumber: number;
  values: Record<string, string>;
  reason: string;
};

export type CsvPreview = {
  validRows: GridRecord[];
  invalidRows: InvalidCsvRow[];
  missingColumns: string[];
};

export type StabilityValues = {
  tau1: number;
  tau2: number;
  tau3: number;
  tau4: number;
  p1: number;
  p2: number;
  p3: number;
  p4: number;
  g1: number;
  g2: number;
  g3: number;
  g4: number;
};

export type StabilityPrediction = {
  prediction: "stable" | "unstable";
  prediction_code: 0 | 1;
};

export type StabilityCsvCell = string | number | boolean | null;

export type StabilityCsvResult = {
  row_count: number;
  predictions: Array<Record<string, StabilityCsvCell>>;
};
