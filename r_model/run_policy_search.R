# Grid search over the three decision variables (154 policies), for perfect triage
# and five levels of imperfect triage.
# Output: outputs/policy_grid.csv, outputs/best_policy_by_triage.csv, outputs/recommended_policy.csv
# Runtime: about 15 minutes on a 2-core laptop (faster with more cores; Windows runs on 1 core).
source("model.R")
dir.create("outputs", showWarnings = FALSE)
REPS <- 100
scenarios <- c(NA, 0, 0.25, 0.5, 0.75, 1)

res <- do.call(rbind, lapply(scenarios, function(cc) run_grid(cc, reps = REPS)))
res$scenario <- scenario_label(res$conservatism)
write.csv(res, "outputs/policy_grid.csv", row.names = FALSE)

# best policy for each triage scenario
best <- do.call(rbind, lapply(scenarios, function(cc)
  pick_best(res[if (is.na(cc)) is.na(res$conservatism) else (!is.na(res$conservatism) & res$conservatism == cc), ])))
write.csv(best, "outputs/best_policy_by_triage.csv", row.names = FALSE)

# recommended policy for Yale: robust to triage uncertainty.
# Meet the guardrail in every scenario; maximize the worst-case share seen in time; prefer the simplest among ties.
key <- paste(res$reserve, res$group_share, res$biweekly)
worst <- aggregate(cbind(pct_in_time, pct_in_time_high) ~ reserve + group_share + biweekly, res, min)
ok <- worst[worst$pct_in_time_high >= HIGH_GUARDRAIL, ]
if (nrow(ok) == 0) ok <- worst[worst$pct_in_time_high == max(worst$pct_in_time_high), ]
ok <- ok[ok$pct_in_time >= max(ok$pct_in_time) - TOLERANCE, ]
rec <- ok[order(ok$biweekly, ok$reserve, ok$group_share), ][1, ]
names(rec)[4:5] <- c("worst_case_pct_in_time", "worst_case_pct_high_in_time")
write.csv(rec, "outputs/recommended_policy.csv", row.names = FALSE)

print(best[, c("scenario", "reserve", "group_share", "biweekly", "pct_in_time", "pct_in_time_high", "avg_wait_late", "utilization")], digits = 3)
cat("\nRecommended (robust to triage uncertainty):\n"); print(rec, digits = 3)
