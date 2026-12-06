import { describe, it, expect } from "vitest";
import {
  aggregateData,
  pivotForGroupBy,
  applyFilters,
  computeCorrelationMatrix,
} from "@/lib/aggregation";
import type { ChartInstruction } from "@/lib/mock-llm";

const sampleRows = [
  { month: "2025-01", region: "North America", revenue: 100, spend: 20, margin: 40 },
  { month: "2025-01", region: "North America", revenue: 50, spend: 10, margin: 20 },
  { month: "2025-01", region: "Europe", revenue: 80, spend: 15, margin: 30 },
  { month: "2025-02", region: "North America", revenue: 200, spend: 40, margin: 50 },
  { month: "2025-02", region: "Europe", revenue: 120, spend: 25, margin: 35 },
];

describe("chart aggregation & helpers", () => {
  it("sums grouped line/bar/stacked_bar data and pivots cleanly", () => {
    const instr: ChartInstruction = {
      task: "plot",
      chart: "stacked_bar",
      x: "month",
      y: "revenue",
      group_by: "region",
      aggregation: "sum",
      filters: {},
      bins: null,
      sort: "asc",
    };
    const agg = aggregateData(sampleRows, instr);
    const pivoted = pivotForGroupBy(agg, "month", "revenue", "region");
    expect(pivoted).toEqual([
      { month: "2025-01", "North America": 150, Europe: 80 },
      { month: "2025-02", "North America": 200, Europe: 120 },
    ]);
  });

  it("computes mean aggregation accurately", () => {
    const instr: ChartInstruction = {
      task: "plot",
      chart: "bar",
      x: "region",
      y: "margin",
      aggregation: "mean",
      filters: {},
      bins: null,
      sort: "desc",
    };
    const agg = aggregateData(sampleRows, instr);
    expect(agg).toEqual([
      { region: "North America", margin: 36.67 },
      { region: "Europe", margin: 32.5 },
    ]);
  });

  it("preserves all columns for table with aggregation none", () => {
    const instr: ChartInstruction = {
      task: "summarize",
      chart: "table",
      x: "month",
      y: "revenue",
      aggregation: "none",
      filters: { region: "europe" },
      bins: null,
      sort: "asc",
    };
    const rows = aggregateData(sampleRows, instr);
    expect(rows).toHaveLength(2);
    expect(Object.keys(rows[0])).toEqual(["month", "region", "revenue", "spend", "margin"]);
  });

  it("handles case-insensitive filters and pairwise correlation", () => {
    const filtered = applyFilters(sampleRows, { region: " north america " });
    expect(filtered).toHaveLength(3);

    const corrRows = [
      { a: 1, b: 10 },
      { a: NaN, b: 999 },
      { a: 2, b: 20 },
      { a: 3, b: 30 },
    ];
    const { matrix } = computeCorrelationMatrix(corrRows, ["a", "b"]);
    expect(matrix[0][1]).toBe(1);
  });
});
