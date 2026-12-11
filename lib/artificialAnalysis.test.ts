import { describe, expect, it, vi } from "vitest";
import { AaFetchError, AA_MODELS_URL, fetchAllAaModels, toAiModelRow } from "./artificialAnalysis";

const NOW = "2026-12-11T12:00:00.000Z";

describe("toAiModelRow", () => {
  it("maps the v2 language/models/free shape", () => {
    const row = toAiModelRow(
      {
        id: "a1",
        name: " Model X ",
        slug: "model-x",
        release_date: "2026-11-01",
        model_creator: { name: "Acme", slug: "acme" },
        evaluations: { artificial_analysis_intelligence_index: 70, artificial_analysis_coding_index: 60 },
        pricing: { price_1m_input_tokens: 2, price_1m_output_tokens: 10 },
        performance: { median_output_tokens_per_second: 120, median_time_to_first_token_seconds: 0.5 },
      },
      NOW
    );
    expect(row).toMatchObject({
      id: "a1",
      name: "Model X",
      creator_name: "Acme",
      intelligence_index: 70,
      coding_index: 60,
      price_blended_1m: 4, // (3×2 + 10) / 4
      tokens_per_second: 120,
      ttft_seconds: 0.5,
      fetched_at: NOW,
    });
    expect(row).not.toHaveProperty("math_index");
  });

  it("prefers the API's blended price when present", () => {
    const row = toAiModelRow(
      { id: "a", name: "n", slug: "s", pricing: { price_1m_input_tokens: 2, price_1m_output_tokens: 10, price_1m_blended_3_to_1: 3.3 } },
      NOW
    );
    expect(row?.price_blended_1m).toBe(3.3);
  });

  it("falls back to performance_v3 when performance is null", () => {
    const row = toAiModelRow(
      {
        id: "a",
        name: "n",
        slug: "s",
        performance: { median_output_tokens_per_second: null, median_time_to_first_token_seconds: null },
        performance_v3: { mean_output_tokens_per_second: 95, mean_time_to_first_token_seconds: 0.8 },
      },
      NOW
    );
    expect(row?.tokens_per_second).toBe(95);
    expect(row?.ttft_seconds).toBe(0.8);
  });

  it("drops models without id, name or slug", () => {
    expect(toAiModelRow({ name: "n", slug: "s" }, NOW)).toBeNull();
  });
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("fetchAllAaModels", () => {
  it("follows pagination until has_more is false", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: [{ id: "1" }], pagination: { page: 1, has_more: true } }))
      .mockResolvedValueOnce(jsonResponse({ data: [{ id: "2" }], pagination: { page: 2, has_more: false } }));
    const models = await fetchAllAaModels("key", fetchImpl as unknown as typeof fetch);
    expect(models.map((m) => m.id)).toEqual(["1", "2"]);
    expect(fetchImpl).toHaveBeenNthCalledWith(1, `${AA_MODELS_URL}?page=1`, { headers: { "x-api-key": "key" } });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("throws with the status and body when the API fails", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("Forbidden for free tier", { status: 403 }));
    await expect(fetchAllAaModels("key", fetchImpl as unknown as typeof fetch)).rejects.toMatchObject({
      status: 403,
      message: expect.stringContaining("Forbidden for free tier"),
    });
    await expect(fetchAllAaModels("key", fetchImpl as unknown as typeof fetch)).rejects.toBeInstanceOf(AaFetchError);
  });
});
