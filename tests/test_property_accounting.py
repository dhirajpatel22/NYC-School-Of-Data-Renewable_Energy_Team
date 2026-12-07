import csv
import json
import unittest
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8-sig") as source:
        return list(csv.DictReader(source))


def valid_bin(value: str) -> str | None:
    token = value.strip()
    if token.endswith(".0"):
        token = token[:-2]
    return token if len(token) == 7 and token.isdigit() and token[0] in "12345" and token != "1000000" else None


class PropertyAccountingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scores = read_csv(ROOT / "data" / "decarbonization_scores.csv")
        cls.geography = read_csv(ROOT / "data" / "geographic" / "building_coordinates.csv")
        cls.groups = read_csv(ROOT / "audit" / "decarbonization_overlap_audit_groups.csv")

    def test_scored_metrics_have_one_row_per_property_with_multiple_bins_preserved_separately(self):
        property_ids = [row["property_id"] for row in self.scores]
        self.assertEqual(len(property_ids), len(set(property_ids)))

        property_bins: dict[str, set[str]] = {}
        for row in self.geography:
            if row["match_type"] != "BIN":
                continue
            bin_id = valid_bin(row["BIN"])
            if bin_id:
                property_bins.setdefault(row["property_id"], set()).add(bin_id)

        multi_bin_property = next(property_id for property_id, bins in property_bins.items() if len(bins) > 1)
        matching_scores = [row for row in self.scores if row["property_id"] == multi_bin_property]
        self.assertEqual(len(matching_scores), 1)
        self.assertGreater(len(property_bins[multi_bin_property]), 1)

        property_total = sum(float(row["emissions_saved_by_heat_pump_tco2e"]) for row in self.scores)
        self.assertAlmostEqual(property_total, 5_129_525.508155231, places=6)

    def test_disjoint_confirmed_and_likely_adjustments_match_the_published_audit_estimate(self):
        confidence_rank = {"confirmed": 0, "likely": 1, "uncertain": 2}
        ordered = sorted(
            (row for row in self.groups if row["confidence"] in {"confirmed", "likely"}),
            key=lambda row: (confidence_rank[row["confidence"]], row["audit_group_id"]),
        )
        used_properties: set[str] = set()
        selected: list[dict[str, str]] = []
        for group in ordered:
            property_ids = {group["parent_property_id"], *json.loads(group["child_property_ids"])}
            if property_ids & used_properties:
                continue
            selected.append(group)
            used_properties.update(property_ids)

        self.assertEqual(len(selected), 568)
        self.assertEqual(Counter(row["confidence"] for row in selected), {"confirmed": 139, "likely": 429})
        fields = {
            "potential_duplicate_emissions_tco2e": 309_416.37,
            "potential_duplicate_ashp_cost": 3_076_040_978.88,
            "potential_duplicate_gshp_cost": 4_462_831_761.52,
        }
        for field, expected in fields.items():
            total = sum(float(row[field]) for row in selected)
            self.assertAlmostEqual(total, expected, places=2)

    def test_confirmed_only_screening_adjustment_uses_disjoint_confirmed_groups(self):
        ordered = sorted(
            (row for row in self.groups if row["confidence"] == "confirmed"),
            key=lambda row: row["audit_group_id"],
        )
        used_properties: set[str] = set()
        selected: list[dict[str, str]] = []
        for group in ordered:
            property_ids = {group["parent_property_id"], *json.loads(group["child_property_ids"])}
            if property_ids & used_properties:
                continue
            selected.append(group)
            used_properties.update(property_ids)

        self.assertEqual(len(selected), 139)
        self.assertEqual(len(used_properties), 380)
        self.assertTrue(all(row["confidence"] == "confirmed" for row in selected))
        fields = {
            "potential_duplicate_emissions_tco2e": 55_899.47,
            "potential_duplicate_ashp_cost": 556_159_194.53,
            "potential_duplicate_gshp_cost": 820_015_875.72,
        }
        for field, expected in fields.items():
            total = sum(float(row[field]) for row in selected)
            self.assertAlmostEqual(total, expected, places=2)

if __name__ == "__main__":
    unittest.main()
