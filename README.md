# Who gets the next therapy slot? Yale MHC capacity model

MGT 809 final project · Samuel Wong, Jian He, Becca Qiu

An interactive site for our simulation of how Yale Mental Health & Counseling could divide a fixed number of clinician hours between initial evaluations, individual therapy and group therapy.

- **Presentation mode:** six sections for the video, with Previous/Next buttons or the arrow keys.
- **Explore mode:** change arrivals, course length, triage, reserve, group share and frequency, and compare policies live.

## What is where

| Path | What it is |
|---|---|
| `index.html`, `css/`, `js/app.js`, `js/charts.js` | The site (plain HTML/CSS/JS, no build step, no libraries) |
| `js/sim.js` | Browser port of `r_model/model.R`, used for live runs |
| `data/data.js`, `data/grid.js` | R model outputs bundled for the site |
| `r_model/` | The final R model (same as `mhc_model_v2.zip` submitted on Canvas), minus the full `policy_grid.csv` (150 KB; compact copy in `data/grid.js`) and the PNG figures |
| `r_export/export_web_data.R` | Exports the Figure 1 and Figure 2 series from the R model for the site |
| `tools/` | `csv2json.js` and `build_data.js` rebuild `data/`; `validate.js` checks `js/sim.js` against R |

## Where the numbers come from

- **Precomputed (R model, authoritative):**
  - every number in Presentation mode
  - the "R result" column and the R cross-check in Explore
- **Live (browser):** the KPIs, semester clock and comparison table in Explore, and the "Run the model live" button on slide 3. These come from `js/sim.js`, a line-by-line port of `model.R`. Only the random-number generator differs.
- **Validation:** across 34 scenario-policy pairs, live results match R within 1.8 percentage points, and the 90% guardrail verdict agrees in all 34 (`node tools/validate.js`).

R results that are precomputed:

- the full policy grid at base demand for perfect triage and 0/25/50/75/100% routed up
- sensitivity runs at 80/90/110/120% arrivals and 75/125% course length, under perfect and fully conservative triage
- the biweekly test

Everything else in Explore is live only, and the site labels which is which.

## Run locally

Open `index.html` in a browser. No server is needed.

To rebuild the data from the R model:

```
cd r_model
Rscript run_policy_search.R && Rscript run_example.R && Rscript run_biweekly.R && Rscript run_sensitivity.R
Rscript ../r_export/export_web_data.R
cd .. && node tools/csv2json.js r_model/outputs data && node tools/build_data.js && node tools/validate.js
```

To regenerate `data/params_table.json`, run `node tools/csv2json.js r_model data` before `build_data.js`.

## Scope and limits

- Timely access and clinical appropriateness are modeled; treatment effectiveness is not.
- Crisis care, acute care and psychiatry are out of scope.
- The baseline is a status quo proxy: Yale does offer group therapy.
- Capacity and arrivals are calibrated from a 2021 Yale figure and the CCMH 2025 benchmark.
- See the Assumptions & sources and Limitations sections of Explore mode.
