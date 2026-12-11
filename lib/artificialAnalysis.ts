// Cliente y mapeo de la API de Artificial Analysis para State of AI.
//
// A inicios de noviembre de 2026 AA reorganizó su API v2: el endpoint
// /api/v2/data/llms/models dejó de existir y el refresco diario empezó a
// fallar. El listado de modelos ahora vive en /api/v2/language/models (solo
// Pro+, responde 403 a llaves Free) y su hermano /api/v2/language/models/free,
// que acepta cualquier llave válida. Usamos /free para no depender del plan.
// Docs: https://artificialanalysis.ai/data-api/docs
//
// Cambios de forma relevantes respecto al endpoint viejo:
// - La respuesta viene paginada: { tier, pagination: { page, has_more, ... }, data }.
// - Velocidad y latencia pasaron a `performance` (y `performance_v3`).
// - El precio blended 3:1 es solo Pro; si no viene, lo calculamos con la
//   misma fórmula de AA: (3 × input + output) / 4.
// - El índice de matemáticas ya no existe: no lo escribimos, así la fila
//   conserva el último valor que tuvo.

export const AA_MODELS_URL = "https://artificialanalysis.ai/api/v2/language/models/free";

// Tope de páginas por corrida: la cuota Free es de 100 requests por 24 h.
export const AA_MAX_PAGES = 10;

export interface AaModel {
  id?: string;
  name?: string;
  slug?: string;
  release_date?: string | null;
  model_creator?: { name?: string; slug?: string } | null;
  evaluations?: Record<string, number | null> | null;
  pricing?: {
    price_1m_input_tokens?: number | null;
    price_1m_output_tokens?: number | null;
    price_1m_blended_3_to_1?: number | null;
  } | null;
  performance?: {
    median_output_tokens_per_second?: number | null;
    median_time_to_first_token_seconds?: number | null;
  } | null;
  performance_v3?: {
    mean_output_tokens_per_second?: number | null;
    mean_time_to_first_token_seconds?: number | null;
  } | null;
}

export interface AaPage {
  data?: AaModel[];
  pagination?: { page?: number; has_more?: boolean } | null;
}

export interface AiModelRow {
  id: string;
  name: string;
  slug: string;
  creator_name: string | null;
  creator_slug: string | null;
  release_date: string | null;
  intelligence_index: number | null;
  coding_index: number | null;
  evaluations: Record<string, number | null>;
  price_input_1m: number | null;
  price_output_1m: number | null;
  price_blended_1m: number | null;
  tokens_per_second: number | null;
  ttft_seconds: number | null;
  fetched_at: string;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function blended(input: number | null, output: number | null): number | null {
  if (input === null || output === null) return null;
  return (3 * input + output) / 4;
}

export function toAiModelRow(m: AaModel, fetchedAt: string): AiModelRow | null {
  if (!m.id || !m.name || !m.slug) return null;
  const priceIn = num(m.pricing?.price_1m_input_tokens);
  const priceOut = num(m.pricing?.price_1m_output_tokens);
  return {
    id: m.id,
    name: m.name.trim(),
    slug: m.slug,
    creator_name: m.model_creator?.name ?? null,
    creator_slug: m.model_creator?.slug ?? null,
    release_date: m.release_date ?? null,
    intelligence_index: num(m.evaluations?.artificial_analysis_intelligence_index),
    coding_index: num(m.evaluations?.artificial_analysis_coding_index),
    evaluations: m.evaluations ?? {},
    price_input_1m: priceIn,
    price_output_1m: priceOut,
    price_blended_1m: num(m.pricing?.price_1m_blended_3_to_1) ?? blended(priceIn, priceOut),
    tokens_per_second:
      num(m.performance?.median_output_tokens_per_second) ??
      num(m.performance_v3?.mean_output_tokens_per_second),
    ttft_seconds:
      num(m.performance?.median_time_to_first_token_seconds) ??
      num(m.performance_v3?.mean_time_to_first_token_seconds),
    fetched_at: fetchedAt,
  };
}

export class AaFetchError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

// Trae todas las páginas del listado. Lanza AaFetchError con el status y un
// extracto del cuerpo si AA responde mal, para que el error quede visible en
// el log del workflow y en los logs de Vercel.
export async function fetchAllAaModels(
  apiKey: string,
  fetchImpl: typeof fetch = fetch
): Promise<AaModel[]> {
  const models: AaModel[] = [];
  for (let page = 1; page <= AA_MAX_PAGES; page++) {
    const url = `${AA_MODELS_URL}?page=${page}`;
    const res = await fetchImpl(url, { headers: { "x-api-key": apiKey } });
    if (!res.ok) {
      const body = (await res.text().catch(() => "")).slice(0, 300);
      throw new AaFetchError(`Artificial Analysis respondió ${res.status} en la página ${page}: ${body}`, res.status);
    }
    const payload = (await res.json()) as AaPage;
    models.push(...(payload.data ?? []));
    if (!payload.pagination?.has_more) break;
  }
  return models;
}
