import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getDemoData, loadRecords, removeSavedRecords, saveRecords } from "../services/api";
import type { GridRecord } from "../types";

type DataContextValue = {
  records: GridRecord[];
  source: "Demo data" | "Your data";
  storageError: string;
  replaceRecords: (records: GridRecord[]) => void;
  resetToDemo: () => void;
};

const DataContext = createContext<DataContextValue | null>(null);

function initialData() {
  const stored = loadRecords();
  return stored.records
    ? { records: stored.records, source: "Your data" as const, storageError: stored.error ?? "" }
    : { records: getDemoData(), source: "Demo data" as const, storageError: stored.error ?? "" };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(initialData);

  const replaceRecords = useCallback((records: GridRecord[]) => {
    const storageError = saveRecords(records);
    setData({ records, source: "Your data", storageError: storageError ?? "" });
  }, []);

  const resetToDemo = useCallback(() => {
    const storageError = removeSavedRecords();
    setData({ records: getDemoData(), source: "Demo data", storageError: storageError ?? "" });
  }, []);

  const value = useMemo(
    () => ({ ...data, replaceRecords, resetToDemo }),
    [data, replaceRecords, resetToDemo],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useGridData(): DataContextValue {
  const context = useContext(DataContext);
  if (!context) throw new Error("useGridData must be used inside DataProvider.");
  return context;
}
