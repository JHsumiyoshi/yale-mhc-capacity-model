# Yale MHC capacity simulation (MGT 809 final project)

Samuel Wong, Jian He, Becca Qiu

**Question:** with a fixed number of clinicians, how should Yale Mental Health & Counseling (MHC) divide clinician hours so more students start appropriate care in time? Does the answer change when triage is imperfect, when demand grows, or when courses of care run longer?

## How to run (base R; the built-in `parallel` package speeds it up on Mac/Linux)

```
Rscript run_policy_search.R   # 1. grid search, picks the recommended policy   (~15 min)
Rscript run_example.R         # 2. the example in the video + Figures 1 and 2  (~2 min)
Rscript run_biweekly.R        # 3. rescheduling vs. less care                  (~2 min)
Rscript run_sensitivity.R     # 4. arrivals and course length                   (~20 min)
```

Steps 2-4 read `outputs/recommended_policy.csv` from step 1 (already included). Seeds are fixed, so reruns give identical numbers.

## Files

| File | What it is |
|---|---|
| `model.R` | Inputs, policies, one-semester simulation, metrics, grid helpers |
| `params_table.csv` | Every input with its value and source type (Yale-specific, external benchmark, assumption) |
| `run_policy_search.R` | 154 policies x 6 triage scenarios; best policy per scenario and a recommendation robust to all of them |
| `run_example.R` | Four policies under perfect and imperfect triage; Figures 1 and 2 |
| `run_biweekly.R` | Splits the biweekly effect into rescheduling vs. fewer sessions |
| `run_sensitivity.R` | Reruns the grid at 80-120% of weekly arrivals and 75%/125% course length |
| `outputs/` | All result tables and the two figures |

## Model

Each week of a 15-week fall semester, a Poisson number of students ask for help (more at midterms and finals). Each has a true need level: High, Standard or Low. 20% are borderline between Standard and Low. Clinicians spend fixed weekly hours on initial evaluations, individual therapy and group therapy. A student in weekly individual therapy holds one clinician hour every week for the whole course of care, so admitting a student today uses capacity for weeks to come. Each week, freed hours first go to evaluated students waiting for therapy (High need first), then group seats are filled, and the remaining hours go to initial evaluations (first come, first served, since need is unknown until evaluated).

**Scope.** "High need" means students who need prompt, more intensive ongoing therapy. Urgent crisis cases, acute care and psychiatry are outside the simulation and assumed to be handled through separate, protected channels.

### Decision variables

| Lever | Meaning |
|---|---|
| Reserved capacity | Share of clinician hours protected for initial evaluations; ongoing care cannot book into it |
| Group capacity | Share of clinician hours given to group therapy (6 students per hour). Low-need students are offered group; 60% accept |
| Therapy frequency | Weekly, or every two weeks for low-need students in individual therapy (High and Standard always weekly) |

### Triage scenarios (not a lever)

- **Perfect triage (benchmark):** every student routed by true need.
- **Imperfect triage, 0-100% routed up:** borderline students cannot be told apart. 0% routes all of them to the low-need path (some true Standard students are under-treated); 100% routes all of them up (some true Low students are over-treated).

### Baseline

**Baseline (status quo proxy):** every student goes to weekly individual therapy and there is no group route. Yale does offer group therapy; this proxy isolates the default-to-individual pattern described in our proposal and is not Yale's actual operating model.

## Metrics

| Group | Metric |
|---|---|
| **A. Timely access** | % seen within target (first therapy session within 1 week for High need, 3 weeks for others); % of High-need students within 1 week (guardrail: at least 90%); weeks to first session early (weeks 1-4) vs. late (weeks 12-15) |
| **B. Clinical appropriateness** | Under-treated: borderline true-Standard students given a low-need plan. Over-treated: borderline true-Low students given individual therapy. % of sessions cut by biweekly scheduling |
| **C. Treatment effectiveness** | **Not modeled.** The simulation tracks who gets which plan and when, not whether care works |

Clinician utilization is reported alongside.

## Data and assumptions (details in `params_table.csv`)

- **Yale-specific:** MHC served over 1,000 students per week in fall 2021, which we use as weekly capacity (1,000 clinician hours). Semester calendar. Yale's stated targets: evaluation within 2-4 weekdays, a therapist within a couple of weeks.
- **External benchmarks:** CCMH 2025 reports about 6.9 appointments per client. Course lengths are calibrated so that the mix-weighted course plus the evaluation equals 6.85. Arrivals = 1,000 / 6.9, or about 145 new students per week. Cross-check: about 4,350 students a year, or 28% of Yale's 15,564 students, between the national counseling-center rate (11%, AUCCCD 2023-24) and the share of students receiving any therapy (37%, Healthy Minds 2024-25).
- **Assumptions:** need mix, share borderline, group acceptance, weekly demand pattern, biweekly stretch, continuing caseload at week 1.

## Results

### 1. Under perfect triage, the baseline proxy is near capacity and late-semester students wait about twice as long (Figure 1)

| Policy | Reserve | Group share | Low-need frequency | % seen in time | % High need within 1 week | Weeks to first session, late semester | Utilization |
|---|---|---|---|---|---|---|---|
| Baseline (status quo proxy) | 0% | 0% | Weekly | 96.0 | 59.9 | 1.90 | 93.0% |
| Stepped care | 0% | 5.3% | Weekly | 100.0 | 99.6 | 1.01 | 87.7% |
| Safeguarded (v1 recommendation) | 15% | 5.3% | Biweekly | 100.0 | 99.9 | 1.00 | 84.4% |
| **Recommended (grid search)** | **0%** | **4%** | **Weekly** | **100.0** | **99.8** | **1.01** | **86.4%** |

Weeks to first session is at least 1 by construction: evaluation in the week a student asks, therapy from the next week.

### 2. Imperfect triage mainly hurts high-need access (Figure 2)

With all borderline students routed up, High-need access within 1 week drops to 92.1% under stepped care, 94.8% under the recommended policy, and 97.4% under the safeguarded policy. All three stay above the 90% guardrail at base demand. Routing 50% up gives the same access as perfect triage, but the care is misallocated: about 118 students are under-treated and 118 over-treated per semester.

### 3. Recalibration changed the recommendation

Best policy by triage scenario (`outputs/best_policy_by_triage.csv`): put 3-4% of clinician hours into group therapy, with no reserve and weekly therapy, in every scenario. The policy robust to all triage scenarios is **4% group share, no reserve, weekly** (worst case: 99.4% seen in time, 94.6% High need within 1 week). The v1 safeguards (15% reserve, biweekly) are not needed at calibrated demand.

### 4. The recommendation changes with demand and course length (`outputs/sensitivity_best.csv`)

| Setting | Best policy, perfect triage | Best policy, all borderline routed up |
|---|---|---|
| Arrivals 80% (116/week) or courses 25% shorter | No change needed | No change needed |
| Arrivals 90% (130/week) | No change needed | 3% group |
| **Base (145/week)** | **4% group** | **3% group** |
| Arrivals 110% (160/week) | 17.5% reserve + 4% group | 20% reserve + 3% group |
| Courses 25% longer | 17.5% reserve + 4% group + biweekly | 17.5% reserve + 3% group + biweekly |
| Arrivals 120% (174/week) | 20% reserve + 4% group + biweekly | 20% reserve + 2% group + biweekly; only 81.5% seen in time |

Two takeaways for management:

- **Protecting evaluation hours is the lever for demand growth.** Once arrivals rise about 10% above the 2021 level, or courses run 25% longer, the best policy reserves 17.5-20% of hours for evaluations. The v1 safeguarded policy holds the guardrail at +10% arrivals under perfect triage (92.4%); the leaner recommended policy does not (86.6%).
- **At +20% demand, allocation alone is not enough.** With conservative triage, the best mix keeps High-need access at 90% only by letting overall in-time access fall to 81.5%. That is the point where Yale needs more capacity, not a better split.

### 5. Biweekly: rescheduling vs. less care (`outputs/biweekly_decomposition.csv`)

The v1 biweekly setting does two things at once. It halves weekly hours (rescheduling), and because the course is stretched only 1.5x, it also cuts sessions: a 5-session course becomes 4 sessions over 8 weeks. The "same sessions" variant stretches it 2x (5 sessions over 10 weeks) to isolate the rescheduling effect.

| Demand | Triage | Weekly | Biweekly, same sessions | Biweekly, fewer sessions |
|---|---|---|---|---|
| 120% | Perfect | 60.8 | 66.9 | 73.4 |
| 120% | 100% routed up | 46.7 | 50.9 | 51.8 |

Values are % of High-need students within 1 week, under the recommended reserve and group share. At high demand, roughly half of the biweekly gain comes from rescheduling and half from delivering less care (about 3% of all sessions). At base demand the effect is negligible. Biweekly should be presented as a clinical choice, not a free scheduling fix.

## Changes from v1

- Recalibrated capacity, arrivals and course lengths to Yale and CCMH figures (v1 used 375 hours, 50 arrivals/week and longer courses).
- Added perfect triage as the benchmark.
- Group capacity is now a share of hours.
- Metrics are split into access vs. appropriateness.
- Baseline relabeled as a status quo proxy.
- Added the sensitivity and biweekly scripts.

## Limits

- Capacity and arrivals rest on a 2021 Yale figure (record demand). MHC has added clinicians since, and national demand has been flat to slightly down, so current pressure may be lower. The sensitivity table shows what changes if it is higher.
- Need mix, borderline share and group acceptance are assumptions without public Yale data.
- Treatment effectiveness, no-shows and clinician types are not modeled.
