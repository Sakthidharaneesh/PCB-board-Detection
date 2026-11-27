/** Reserved frontend API client boundary; the runnable dashboard currently uses root src/. */
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

export async function fetchSummary() {
  const response = await fetch(`${API_BASE_URL}/analytics/summary`);
  if (!response.ok) throw new Error('Unable to load analytics summary');
  return response.json();
}
