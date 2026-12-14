import { describe, expect, it } from "vitest";
import { formatValue, localized, scalePoints, shares, withoutHiddenFeatures, type Dashboard, type DashboardSection } from "./dashboard";

function section(key: string, kpiKeys: string[], tableKeys: string[] = []): DashboardSection {
  return {
    key,
    ability: "x",
    title: key,
    title_en: key,
    link: "/",
    kpis: kpiKeys.map((kpiKey) => ({ key: kpiKey, label: kpiKey, label_en: kpiKey, value: 1, format: "number", tone: null })),
    charts: [],
    tables: tableKeys.map((tableKey) => ({ key: tableKey, title: tableKey, title_en: tableKey, columns: [], rows: [] })),
  };
}

describe("withoutHiddenFeatures", () => {
  const dashboard = (sections: DashboardSection[]): Dashboard => ({
    period: { key: "30d", from: "", to: "" },
    roles: [],
    generated_at: "",
    sections,
  });

  it("drops the blocks of the hidden features", () => {
    const result = withoutHiddenFeatures(dashboard([section("orders", ["a"]), section("stock", ["a"]), section("vendors", ["a"]), section("invoices", ["a"])]));

    expect(result.sections.map((s) => s.key)).toEqual(["orders"]);
  });

  it("drops the hidden figures inside a block that stays, and keeps the others", () => {
    const result = withoutHiddenFeatures(
      dashboard([
        section("catalog", ["products_published", "offers_pending"], ["offers_pending_oldest"]),
        section("alerts", ["stalled_orders", "low_stock"], ["low_stock_list"]),
        section("finance", ["collected", "commissions", "owed_to_vendors"]),
      ]),
    );

    expect(result.sections[0].kpis.map((k) => k.key)).toEqual(["products_published"]);
    expect(result.sections[0].tables).toEqual([]);
    expect(result.sections[1].kpis.map((k) => k.key)).toEqual(["stalled_orders"]);
    expect(result.sections[2].kpis.map((k) => k.key)).toEqual(["collected"]);
  });

  it("drops a block left with nothing", () => {
    expect(withoutHiddenFeatures(dashboard([section("alerts", ["low_stock"], ["low_stock_list"])])).sections).toEqual([]);
  });
});

describe("formatValue", () => {
  it("formats amounts, percentages and counts", () => {
    expect(formatValue(118000, "money")).toBe("118 000 F CFA");
    expect(formatValue(12.5, "percent")).toBe("12,5 %");
    expect(formatValue(1234, "number")).toBe("1 234");
    expect(formatValue(0, "money")).toBe("0 F CFA");
  });
});

describe("localized", () => {
  it("falls back to French when the English wording is missing", () => {
    expect(localized("Ventes", "Sales", "en")).toBe("Sales");
    expect(localized("Ventes", "", "en")).toBe("Ventes");
    expect(localized("Ventes", "Sales", "fr")).toBe("Ventes");
  });
});

describe("shares", () => {
  it("gives each slice its percentage", () => {
    expect(shares([1, 1, 2])).toEqual([25, 25, 50]);
  });

  it("is all zeros without data", () => {
    expect(shares([0, 0])).toEqual([0, 0]);
    expect(shares([])).toEqual([]);
  });
});

describe("scalePoints", () => {
  it("scales to the highest value, zero at the bottom", () => {
    expect(scalePoints([0, 5, 10], 100, 50)).toEqual([
      { x: 0, y: 50 },
      { x: 50, y: 25 },
      { x: 100, y: 0 },
    ]);
  });

  it("centres a single point and flattens an all-zero series", () => {
    expect(scalePoints([7], 100, 50)).toEqual([{ x: 50, y: 0 }]);
    expect(scalePoints([0, 0], 100, 50).every((point) => point.y === 50)).toBe(true);
  });
});
