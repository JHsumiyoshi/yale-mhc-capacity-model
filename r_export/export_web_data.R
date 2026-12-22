# Exports the extra series the website plots, using the final R model unchanged.
# Run from the R model folder:  Rscript ../site/r_export/export_web_data.R  (or copy next to model.R)
# Writes outputs/web_waits_by_week.csv (Figure 1 data) and outputs/web_triage_curves.csv (Figure 2 data).
source("model.R")
rec_row <- read.csv("outputs/recommended_policy.csv")
recommended <- make_policy("Recommended (grid search)", rec_row$reserve, rec_row$group_share, as.logical(rec_row$biweekly))
policies <- list(baseline, stepped_care, safeguarded, recommended)

w <- do.call(rbind, lapply(policies, function(pol)
  data.frame(policy = pol$name, week = 1:15, wait_weeks = evaluate_waits(pol, NA, reps = 200))))
write.csv(w, "outputs/web_waits_by_week.csv", row.names = FALSE)

tc <- do.call(rbind, lapply(policies, function(pol) do.call(rbind, lapply(c(NA, 0, 0.25, 0.5, 0.75, 1), function(cc) {
  m <- evaluate_policy(pol, cc, reps = 100)$mean
  data.frame(policy = pol$name, conservatism = cc, scenario = scenario_label(cc),
             pct_in_time = m["pct_in_time"], pct_in_time_high = m["pct_in_time_high"],
             undertreated = m["undertreated"], overtreated = m["overtreated"], row.names = NULL)
}))))
write.csv(tc, "outputs/web_triage_curves.csv", row.names = FALSE)
cat("exported\n")
