# NYC School of Data - Renewable Energy Civic Data Project

## Project Overview
We are exploring renewable energy in New York City through a civic data project.

Current stage: brainstorming questions and evaluating potential datasets.

## Research Question
To be determined after initial dataset exploration.

## Data Sources
Add sources as we evaluate them.

| Dataset | Provider / Link | Geography | Time Coverage | Status |
|---------|-----------------|-----------|---------------|--------|
| TBD     | TBD             | TBD       | TBD           | Exploring |

Document relevant units, update frequency, access requirements, and usage restrictions for selected datasets.

## Repository Structure

```text
├── README.md
├── .gitignore
├── requirements.txt
├── data/
│   ├── README.md
│   ├── raw/
│   └── processed/
├── notebooks/
├── src/
├── outputs/
└── docs/
```

| Folder | Purpose |
|--------|---------|
| `data/` | Dataset documentation, raw data, and cleaned data |
| `notebooks/` | Exploratory analysis and working notebooks |
| `src/` | Reusable collection, cleaning, and analysis code |
| `outputs/` | Generated figures, tables, and results |
| `docs/` | Project planning, decisions, and supporting documentation |


## Getting Started
Setup instructions will be added once we choose our tools.

Planned steps:
1. Clone the repository.
2. Create a project environment.
3. Install dependencies.
4. Obtain the required datasets.
5. Run the analysis.


## Findings and Deliverables
To be updated as analysis progresses.

## Assessment records and overlap audit

`property_id` is the primary assessment and metric unit. A property may contain multiple BINs; the separate geographic lookup preserves those one-to-many locations without allocating property-level emissions or costs to individual BINs. The dashboard counts distinct valid BINs as **BIN-identified buildings**, a proxy rather than an authoritative physical-building inventory. BBL fallback locations do not establish BIN associations.

The audit files in `audit/` link candidate parent and child reporting records with `confirmed`, `likely`, and `uncertain` confidence labels. These are heuristic screening classifications, not external verification of reporting lineage or electrification project scopes. Shared BINs or BBLs alone do not prove overlap. The Overview uses property-disjoint confirmed-only adjustments as its primary aggregate estimates and retains original, unadjusted totals for reference. Likely and uncertain relationships remain in the audit data but do not adjust totals or screen selections.

Prioritization and budget scenarios use pairwise confirmed-only screening, excluding only explicitly linked pairs rather than every property in a connected group. Confirmed reporting-overlap relationships are screening proxies to reduce potential double-counting, not independently verified electrification project conflicts. The original score formula and full property ranking remain unchanged; prioritization labels retained and excluded records.


## Team

| Name               | Role                | Email               |
|--------------------|---------------------|---------------------|
| Thomas Shin        | Project Manager     | thshin@bu.edu       |
| Dhiraj Patel       | Project Lead        | dhirajp@bu.edu      |
| Julia Haus         | Developer           | jphaus@bu.edu       |
| Mahika Kasarabada  | Developer           | mkasa26@bu.edu      |
| Sophia Ye          | Developer           | sophiaye@bu.edu     |
| Nina Chiladze      | Developer           | nina25@bu.edu       |


