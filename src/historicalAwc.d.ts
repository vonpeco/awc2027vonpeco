export interface HistoricalAwcCriterion {
  id: string;
  order: number;
  title: string;
  sourceText: string;
  group: string;
  difficulty: Array<"easy" | "medium" | "hard">;
  validationMode: "manual";
  automaticRule: null;
  manualInstructions: string;
  status: "completed";
  assignedAnimeIds: number[];
  notes: string;
  evidenceIds: string[];
}
export interface HistoricalAwcEntry {
  node: { id: number; title: string };
  list_status: { status: "completed"; start_date: string; finish_date: string };
}
export interface HistoricalAwcImport {
  year: number;
  startDate?: string;
  endDate?: string;
  criteria: HistoricalAwcCriterion[];
  anime: HistoricalAwcEntry[];
  groups: string[];
  originalText: string;
  level: string | null;
}
export function parseHistoricalAwcBbcode(source: string): HistoricalAwcImport;
