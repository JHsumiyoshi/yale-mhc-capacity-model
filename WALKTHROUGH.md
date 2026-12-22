# Six-minute video walkthrough

Open the site in Presentation mode (full screen, F11). Use the → key to advance. The live numbers below are from the browser simulation; they may differ from R by about a point.

| Time | Screen | What to show and say |
|---|---|---|
| 0:00–0:45 | **01 Business problem** | One admission books an hour a week for about 6 weeks. Point at the baseline curve: 1.0 week in September, about 2.2 weeks by finals, and 40% of high-need students miss the 1-week target. |
| 0:45–1:30 | **02 How the model works** | Walk the flow left to right. Then cover the weekly order (freed hours → waiting students, group seats, then evaluations), the three levers, and the two scenarios. |
| 1:30–2:40 | **03 Policy comparison** | **Click "Run the model live"** (the required live example, about 1 second). Live numbers appear under the R numbers and match them. The grid search picks 4% of hours for group therapy, with no reserve and weekly sessions. |
| 2:40–3:20 | **04 Triage uncertainty** | High-need access drops as more unclear cases are routed up, but the recommended policy stays above 90% (94.8%). Routing half up matches perfect access but under- and over-treats about 118 students each. |
| 3:20–4:00 | **05 Stress testing** | Base row first, then +10% (recommended fails at 87%; the best policy adds a 17.5% reserve), then +20% (only 81.5% seen in time under conservative triage). |
| 4:00–5:00 | **Explore mode (live)** | 1. Click **+10% demand**: the recommended policy shows "below 90% guardrail" (~88%). 2. Click **Load R's best policy for this scenario**: 17.5% reserve + 4% group restores it (~95%). 3. Click **+20% demand**, set Triage to **Imperfect** (100%), and click **Load R's best policy**: high need is held at ~90% but only ~82% of all students are seen in time. Capacity, not allocation, is the limit. |
| 5:00–5:45 | **06 Recommendation** | Three cards: normal demand, rising demand, surge. Name the two weekly signals to monitor. |
| 5:45–6:00 | Close | Inputs come from Yale (2021) and the CCMH 2025 benchmark; the rest are stated assumptions. Treatment effectiveness is not modeled. Point to Explore → Assumptions & sources. |

## Backups if something breaks during recording

- Every slide number comes from R, so the presentation works even if the live run is skipped.
- Explore presets reset the scenario in one click. Clicking **Recommended** under Policy resets the policy.
