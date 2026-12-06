# NYC Heat Pump Electrification Intelligence

**Live Dashboard:** [Explore the Dashboard](https://dhirajpatel22.github.io/NYC-School-Of-Data-Renewable_Energy_Team/)

## Project Overview

Our project uses publicly available New York City data to identify and prioritize buildings for transitioning from natural gas heating to electric heat pumps. By integrating energy consumption, greenhouse gas emissions, building characteristics, energy audits, and permit records, we estimate potential emissions reductions and electrification costs.

We developed a decarbonization scoring methodology and an interactive dashboard that allows users to explore properties, compare electrification opportunities, identify geographic trends, and evaluate investment strategies under limited budgets.

**Current stage:** Data analysis, scoring methodology, and dashboard development completed. 

## Research Question

How can publicly available New York City data be used to prioritize buildings for heating electrification and achieve the greatest potential greenhouse gas emissions reductions under limited financial resources?

Supporting questions include:

- Which buildings present the most cost-effective opportunities for transitioning from natural gas heating to electric heat pumps?
- How do potential emissions reductions and electrification costs vary across boroughs, neighborhoods, and building types?
- How can limited electrification funding be allocated across properties to maximize potential emissions reductions?
- What limitations exist in publicly available building data, and how could additional data improve electrification planning?

## Data Sources

| Dataset | Provider / Link | Geography | Time Coverage | Status |
|---|---|---|---|---|
| Local Law 84 – Building Energy and Water Data Disclosure | [NYC Open Data](https://data.cityofnewyork.us/Environment/NYC-Building-Energy-and-Water-Data-Disclosure-for-/5zyy-y8am) | NYC | Annual reporting | Integrated |
| Local Law 87 – Energy Audit Data | [NYC Open Data](https://data.cityofnewyork.us/Environment/LL87-Energy-Audit-Data/au6c-jqvf) | NYC | 2019–2024 | Integrated |
| DOB NOW: Build – Approved Permits | [NYC Open Data](https://data.cityofnewyork.us/Housing-Development/DOB-NOW-Build-Approved-Permits/rbx6-tga4) | NYC | Historical and ongoing | Analyzed |
| DOB Permit Issuance | [NYC Open Data](https://data.cityofnewyork.us/Housing-Development/DOB-Permit-Issuance/ipu4-2q9a/about_data) | NYC | Historical permit records | Analyzed |
| DOB NOW: Electrical Permits | NYC Open Data | NYC | Historical and ongoing | Analyzed |
| Clean Air Tracking System (CATS) Permits | [NYC Open Data](https://data.cityofnewyork.us/Environment/Clean-Air-Tracking-System-CATS-Permits/f4rp-2kvy) | NYC | Historical and ongoing | Analyzed |
| Primary Land Use Tax Lot Output (PLUTO) | [NYC Open Data](https://data.cityofnewyork.us/City-Government/Primary-Land-Use-Tax-Lot-Output-PLUTO-/64uk-42ks) | NYC | Periodic releases | Integrated |
| Building Centroid Points (BUILDING_P) | NYC GIS | NYC | Periodic releases | Integrated |

**Dataset applications:**

- **Local Law 84:** Establishes baseline building energy consumption, natural gas usage, greenhouse gas emissions, and floor area.
- **Local Law 87:** Provides energy audit records, existing heating and cooling system information, and recommended energy conservation measures.
- **DOB NOW and DOB Permit Issuance:** Help identify evidence of heat pump installations, natural gas equipment replacements, and other heating infrastructure modifications.
- **DOB Electrical Permits:** Provide supplementary evidence of electrical work potentially associated with heating electrification.
- **CATS:** Provides boiler registrations, boiler work permits, and other records related to existing heating infrastructure.
- **PLUTO:** Provides property characteristics, land use information, and geographic data.
- **BUILDING_P:** Provides building centroid coordinates associated with Building Identification Numbers (BINs) for geographic visualization.

All government datasets used in this project are publicly accessible. Reporting coverage, update frequency, and data availability vary by source.

Key measurement units include:

- Energy consumption: thousand British thermal units (kBtu).
- Greenhouse gas emissions: metric tons of carbon dioxide equivalent (tCO₂e).
- Potential annual emissions reductions: tCO₂e/year.
- Building floor area: square feet.
- Estimated electrification costs: US dollars.
- Cost-effectiveness: dollars per metric ton of annual emissions reduction.
- Decarbonization score: percentile ranking from 0 to 100.

Large raw datasets are excluded from version control where appropriate and can be obtained directly from their respective providers.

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
|---|---|
| `data/` | Dataset documentation, raw government datasets, and cleaned and integrated data |
| `notebooks/` | Exploratory data analysis, emissions calculations, cost estimation, and methodology development |
| `src/` | Reusable data collection, cleaning, integration, and analysis code |
| `outputs/` | Generated figures, tables, decarbonization scores, and analytical results |
| `docs/` | Project planning, research, methodology, conference proposal, and supporting documentation |

## Getting Started

The project uses Python for data processing and analysis, and React, TypeScript, and Vite for the interactive dashboard.

**Data analysis setup:**

1. Clone the repository.
2. Navigate to the project directory.
3. Create a Python virtual environment.

```bash
python -m venv .venv
```

4. Activate the virtual environment.

```bash
source .venv/bin/activate
```

5. Install the required dependencies.

```bash
pip install -r requirements.txt
```

6. Obtain the required datasets from the sources listed above and place them in the appropriate data directories.
7. Run the data processing scripts and analysis notebooks to generate the processed datasets and decarbonization scores.

**Dashboard setup:**

Navigate to the dashboard directory and install the frontend dependencies.

```bash
npm install
```

Start the local development server:

```bash
npm run dev
```

To create a production build:

```bash
npm run build
```

To run the frontend tests:

```bash
npm test
```

Alternatively, access the deployed dashboard directly through [GitHub Pages](https://dhirajpatel22.github.io/NYC-School-Of-Data-Renewable_Energy_Team/).

## Findings and Deliverables

Our analysis demonstrates how publicly available NYC datasets can be integrated to identify and prioritize potential building electrification opportunities.

**Key findings:**

- Our decarbonization assessment dataset contains over 27,000 property-level assessment records.
- Potential electrification costs and emissions reductions vary substantially across properties, building types, and geographic areas.
- Properties with the highest absolute potential emissions reductions are not necessarily the most cost-effective electrification opportunities.
- Different prioritization strategies can produce substantially different potential emissions reductions under the same budget.
- Publicly available data on existing heating infrastructure is limited, making it difficult to definitively identify which buildings have already transitioned to heat pumps.
- Overlapping property reporting records introduce potential double-counting risks when aggregating emissions and costs.
- Approximately 99.58% of assessment records were successfully associated with geographic locations using building centroids or tax-lot coordinates.

**Project deliverables:**

- Integrated and cleaned NYC building datasets.
- Analysis of existing heating infrastructure and potential heat pump installations using energy audits and permit records.
- Property-level estimates of electrification costs and potential annual emissions reductions.
- A decarbonization scoring methodology that incorporates potential emissions reductions, electrification costs, and confidence in cost estimates into a percentile ranking from 0 to 100.
- A geographic lookup dataset connecting property assessments to building and tax-lot locations.
- A reporting overlap audit to reduce potential double-counting.
- An interactive dashboard featuring five main pages:
  - **Overview:** Citywide summary of electrification opportunities, emissions, costs, and geographic trends.
  - **Building Explorer:** Interactive map with property search, filtering, and color-coded decarbonization scores.
  - **Building Profile:** Detailed property-level energy, emissions, cost, and scoring information.
  - **Prioritization:** Ranked property assessments with comparison and export capabilities.
  - **Budget Scenarios:** Interactive budget allocation and comparison of different property selection strategies.

The dashboard is intended to provide policymakers with a starting point for identifying electrification opportunities rather than a definitive assessment of technical feasibility. Cost and emissions estimates are subject to assumptions and limitations in the available data, and permit records do not necessarily confirm completed installations.

Additional data on existing heating infrastructure, completed natural gas-to-heat pump conversions, and actual installation costs could significantly improve the accuracy of our estimates and enable more advanced predictive models.

AI was used as a supporting tool for debugging, troubleshooting data processing issues, and improving development efficiency. All major project decisions, emissions calculations, cost estimation methods, scoring methodologies, and interpretations of the findings were developed and controlled by our team.

## Team

Our team consists of Boston University Data Science students and members of the Boston University Data Science Association (BUDSA).

| Name | Role | Email |
|---|---|---|
| Thomas Shin | Project Manager | thshin@bu.edu |
| Dhiraj Patel | Project Lead | dhirajp@bu.edu |
| Julia Haus | Developer | jphaus@bu.edu |
| Mahika Kasarabada | Developer | mkasa26@bu.edu |
| Sophia Ye | Developer | sophiaye@bu.edu |
| Nina Chiladze | Developer | nina25@bu.edu |
