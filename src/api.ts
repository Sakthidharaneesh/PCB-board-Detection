export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000';

export interface BackendDefect {
  id?: number;
  defect_type: string;
  confidence: number;
  severity: 'minor' | 'warning' | 'critical' | string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BackendInspection {
  id: number;
  board_id: string;
  image_url: string | null;
  gradcam_url: string | null;
  passed: boolean;
  created_at: string;
  defects: BackendDefect[];
}

export interface HealthResponse {
  status: string;
  app: string;
  model_loaded: boolean;
  active_model?: string;
  model_path?: string;
  synthetic_fallback?: boolean;
}

export interface AnalyticsSummary {
  total_inspections: number;
  passed_inspections: number;
  yield_rate: number;
  defect_counts: Record<string, number>;
  trend: Array<{ date: string; passed: number; defects: number; yield: number }>;
}

export interface ModelBenchmarkRow {
  'mAP@0.5': number;
  'mAP@0.5:0.95': number;
  Precision: number;
  Recall: number;
  'F1-Score': number;
  'FPS (Inference)': number;
  'Latency (ms)': number;
}

export interface PerClassMetricRow {
  'Defect Class': string;
  Precision: number;
  Recall: number;
  'F1-Score': number;
  'mAP@0.5': number;
  'mAP@0.5:0.95': number;
}

export interface ModelsResponse {
  active_model: string;
  model_path: string;
  synthetic_fallback: boolean;
  available_models: Array<{
    id: string;
    label: string;
    fps: number;
    precision: number;
    map50: number;
  }>;
  benchmarks: Record<string, ModelBenchmarkRow>;
  per_class_metrics: PerClassMetricRow[];
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => fetchJson<HealthResponse>('/health'),
  models: () => fetchJson<ModelsResponse>('/models'),
  analyticsSummary: () => fetchJson<AnalyticsSummary>('/analytics/summary'),
  listInspections: (limit = 15) => fetchJson<BackendInspection[]>(`/inspections?page=1&page_size=${limit}`),
  inspectImage: async (file: File, boardId: string, modelType: string, confThreshold: number) => {
    const form = new FormData();
    form.append('file', file);
    const params = new URLSearchParams({
      board_id: boardId || 'uploaded-board',
      model_type: modelType,
      conf_threshold: String(confThreshold),
    });
    return fetchJson<BackendInspection>(`/inspect?${params.toString()}`, {
      method: 'POST',
      body: form,
    });
  },
  sendFeedback: (inspectionId: number, defectId: number | undefined, decision: 'confirm' | 'false_positive') =>
    fetchJson<{ status: string; active_learning_queued: boolean }>(`/inspections/${inspectionId}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ defect_id: defectId, decision }),
    }),
  ejectBoard: (boardId: string) =>
    fetchJson<{ status: string; board_id: string; protocol: string }>(
      `/hardware/eject?board_id=${encodeURIComponent(boardId)}`,
      { method: 'POST' },
    ),
};
