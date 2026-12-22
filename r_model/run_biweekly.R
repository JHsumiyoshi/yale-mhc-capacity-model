# Separates the two effects of biweekly therapy for low-need students:
#   rescheduling (same total sessions, spread over twice the weeks) vs. less care (a 5-session course becomes 4 sessions over 8 weeks).
# Needs outputs/recommended_policy.csv. Output: outputs/biweekly_decomposition.csv. Runtime: about 2 minutes.
source("model.R")
REPS <- 200
rec_row <- read.csv("outputs/recommended_policy.csv")
variants <- list(
  list(label = "Weekly",                          biweekly = FALSE, stretch = 1.5),
  list(label = "Biweekly, same sessions (5 -> 5)", biweekly = TRUE,  stretch = 2.0),
  list(label = "Biweekly, fewer sessions (5 -> 4)", biweekly = TRUE,  stretch = 1.5)
)
out <- list()
for (arr in c(1, 1.2)) for (cc in c(NA, 1)) for (v in variants) {
  p <- default_params(); p$base_arrivals <- round(p$base_arrivals * arr); p$biweekly_stretch <- v$stretch
  pol <- make_policy(v$label, rec_row$reserve, rec_row$group_share, v$biweekly)
  m <- evaluate_policy(pol, cc, reps = REPS, p = p)$mean
  out[[length(out) + 1]] <- data.frame(arrivals = paste0(round(100 * arr), "% of base"), scenario = scenario_label(cc),
    variant = v$label, pct_in_time = round(100 * m["pct_in_time"], 1), pct_high_in_time = round(100 * m["pct_in_time_high"], 1),
    wait_late = round(m["avg_wait_late"], 2), pct_all_sessions_cut = round(100 * m["pct_sessions_cut"], 1), row.names = NULL)
}
out <- do.call(rbind, out)
write.csv(out, "outputs/biweekly_decomposition.csv", row.names = FALSE)
print(out)
