# Sensitivity of the recommendation to weekly arrivals and course length.
# For each setting, reruns the full policy grid under perfect triage and fully conservative triage,
# picks the best policy, and checks how the fixed policies hold up.
# Needs outputs/recommended_policy.csv from run_policy_search.R.
# Output: outputs/sensitivity_best.csv, outputs/sensitivity_fixed_policies.csv
# Runtime: about 20 minutes on a 2-core laptop.
source("model.R")
REPS <- 50
rec_row <- read.csv("outputs/recommended_policy.csv")
recommended <- make_policy("Recommended", rec_row$reserve, rec_row$group_share, as.logical(rec_row$biweekly))
fixed <- list(baseline, stepped_care, safeguarded, recommended)

settings <- rbind(
  data.frame(factor = "Weekly arrivals", level = c(0.8, 0.9, 1.0, 1.1, 1.2)),
  data.frame(factor = "Course length",   level = c(0.75, 1.25))
)
scenarios <- c(NA, 1)

best_out <- list(); fixed_out <- list()
for (k in seq_len(nrow(settings))) {
  p <- default_params()
  if (settings$factor[k] == "Weekly arrivals") p$base_arrivals <- round(p$base_arrivals * settings$level[k])
  if (settings$factor[k] == "Course length")   p$duration_scale <- settings$level[k]
  for (cc in scenarios) {
    g <- run_grid(cc, reps = REPS, p = p)
    b <- pick_best(g)
    best_out[[length(best_out) + 1]] <- data.frame(factor = settings$factor[k], level = settings$level[k],
      arrivals_per_week = p$base_arrivals, scenario = scenario_label(cc), b[, c("reserve", "group_share", "biweekly",
      "pct_in_time", "pct_in_time_high", "avg_wait_late", "utilization")])
    for (pol in fixed) {
      m <- evaluate_policy(pol, cc, reps = REPS, p = p)$mean
      fixed_out[[length(fixed_out) + 1]] <- data.frame(factor = settings$factor[k], level = settings$level[k],
        scenario = scenario_label(cc), policy = pol$name, pct_in_time = m["pct_in_time"],
        pct_in_time_high = m["pct_in_time_high"], meets_guardrail = m["pct_in_time_high"] >= HIGH_GUARDRAIL,
        avg_wait_late = m["avg_wait_late"], row.names = NULL)
    }
    cat(settings$factor[k], settings$level[k], scenario_label(cc), "done\n")
  }
}
best_out <- do.call(rbind, best_out); fixed_out <- do.call(rbind, fixed_out)
write.csv(best_out, "outputs/sensitivity_best.csv", row.names = FALSE)
write.csv(fixed_out, "outputs/sensitivity_fixed_policies.csv", row.names = FALSE)
print(best_out, digits = 3)
