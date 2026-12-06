import { describe, it, expect } from "vitest";
import { aggregateData } from "@/lib/aggregation";
import type { ChartInstruction } from "@/lib/mock-llm";

const supportUsageRows = [
  { hour: 8, location: "NYC", usage_peaks: 120 },
  { hour: 9, location: "NYC", usage_peaks: 150 },
  { hour: 10, location: "NYC", usage_peaks: 200 },
  { hour: 11, location: "NYC", usage_peaks: 220 },
  { hour: 12, location: "SF", usage_peaks: 180 },
  { hour: 13, location: "SF", usage_peaks: 210 },
  { hour: 14, location: "SF", usage_peaks: 240 },
  { hour: 15, location: "London", usage_peaks: 190 },
  { hour: 16, location: "London", usage_peaks: 230 },
  { hour: 17, location: "London", usage_peaks: 260 },
];

describe("scatter plot aggregation for support_usage.csv", () => {
  it("preserves numeric hour values for NYC, SF, and London with mean aggregation", () => {
    const instruction: ChartInstruction = {
      task: "plot",
      chart: "scatter",
      x: "hour",
      y: "usage_peaks",
      group_by: "location",
      aggregation: "mean",
      filters: {},
      bins: null,
      sort: "asc",
    };

    const result = aggregateData(supportUsageRows, instruction);
    expect(result.map((r) => r.hour)).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(result.filter((r) => r.location === "SF").map((r) => r.hour)).toEqual([12, 13, 14]);
    expect(result.filter((r) => r.location === "London").map((r) => r.hour)).toEqual([15, 16, 17]);
  });

  it("preserves numeric hour values with none aggregation", () => {
    const instruction: ChartInstruction = {
      task: "plot",
      chart: "scatter",
      x: "hour",
      y: "usage_peaks",
      group_by: "location",
      aggregation: "none",
      filters: {},
      bins: null,
      sort: "asc",
    };

    const result = aggregateData(supportUsageRows, instruction);
    expect(result.filter((r) => r.location === "SF").map((r) => [r.hour, r.usage_peaks])).toEqual([
      [12, 180],
      [13, 210],
      [14, 240],
    ]);
    expect(result.filter((r) => r.location === "London").map((r) => [r.hour, r.usage_peaks])).toEqual([
      [15, 190],
      [16, 230],
      [17, 260],
    ]);
  });
});
