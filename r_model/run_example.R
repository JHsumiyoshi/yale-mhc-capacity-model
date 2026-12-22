# Reproduces the example shown in the video.
# Needs outputs/recommended_policy.csv from run_policy_search.R.
# Output: outputs/example_results.csv, outputs/fig1_semester_clock.png, outputs/fig2_triage.png
# Runtime: about 2 minutes.
source("model.R")
dir.create("outputs", showWarnings = FALSE)
REPS <- 200
rec_row <- read.csv("outputs/recommended_policy.csv")
recommended <- make_policy("Recommended (grid search)", rec_row$reserve, rec_row$group_share, as.logical(rec_row$biweekly))
policies <- list(baseline, stepped_care, safeguarded, recommended)
same <- function(a, b) a$reserve == b$reserve && abs(a$group_share - b$group_share) < 1e-9 && a$biweekly == b$biweekly
policies <- policies[!sapply(seq_along(policies), function(i) i < 4 && same(policies[[i]], recommended)) | seq_along(policies) == 4]
pname <- sapply(policies, `[[`, "name")
cols <- c("Baseline (status quo proxy)" = "#8c8c8c", "Stepped care" = "#257de0",
          "Safeguarded (v1 recommendation)" = "#f47230", "Recommended (grid search)" = "#00b894")[pname]

# ---- results table, grouped by access / appropriateness ------------------
tab <- do.call(rbind, lapply(policies, function(pol) do.call(rbind, lapply(c(NA, 0, 0.5, 1), function(cc) {
  m <- evaluate_policy(pol, cc, reps = REPS)$mean
  data.frame(policy = pol$name, triage = scenario_label(cc),
             reserve = pol$reserve, group_share = pol$group_share, biweekly_low_need = pol$biweekly,
             access_pct_seen_in_time = round(100 * m["pct_in_time"], 1),
             access_pct_high_need_within_1wk = round(100 * m["pct_in_time_high"], 1),
             access_wait_weeks_early = round(m["avg_wait_early"], 2),
             access_wait_weeks_late  = round(m["avg_wait_late"], 2),
             approp_undertreated_borderline = round(m["undertreated"]),
             approp_overtreated_borderline  = round(m["overtreated"]),
             approp_pct_sessions_cut_by_biweekly = round(100 * m["pct_sessions_cut"], 1),
             utilization_pct = round(100 * m["utilization"], 1), row.names = NULL)
}))))
write.csv(tab, "outputs/example_results.csv", row.names = FALSE)
print(tab)

# ---- Figure 1: the semester clock, perfect triage ------------------------
waits <- sapply(policies, function(pol) evaluate_waits(pol, NA, reps = REPS))
colnames(waits) <- pname
ymax <- max(2.5, max(waits) * 1.1)
png("outputs/fig1_semester_clock.png", width = 1800, height = 1050, res = 200)
par(mar = c(4.5, 4.5, 3.5, 12), family = "sans", las = 1, bty = "n", col.axis = "#555555")
plot(NA, xlim = c(1, 15), ylim = c(0, ymax), xlab = "Week of the semester the student asks for help",
     ylab = "Weeks until first therapy session", xaxt = "n",
     main = "Asking for help later in the semester means waiting longer (perfect triage)", font.main = 1, cex.main = 1.0)
axis(1, at = 1:15)
bands <- list(c(6.5, 8.5, "Midterms", 0.97), c(12.5, 13.5, "Thanksgiving", 0.90), c(13.5, 15.5, "Reading + finals", 0.97))
for (b in bands) rect(as.numeric(b[1]), 0, as.numeric(b[2]), ymax,
                      col = if (b[3] == "Thanksgiving") "#f8f8f8" else "#efefef", border = NA)
for (b in bands) text(mean(as.numeric(b[1:2])), ymax * as.numeric(b[4]),
                      if (b[3] == "Thanksgiving") "Thanks-\ngiving" else b[3], cex = 0.6, col = "#777777")
abline(h = seq(0, 4, 0.5), col = "#e6e6e6", lwd = 0.8)
for (k in pname) { lines(1:15, waits[, k], col = cols[k], lwd = 2.2); points(1:15, waits[, k], col = cols[k], pch = 16, cex = 0.7) }
par(xpd = TRUE)
ypos <- waits[15, ]; o <- order(ypos)
for (j in 2:length(o)) if (ypos[o[j]] - ypos[o[j - 1]] < 0.12 * ymax / 2.5) ypos[o[j]] <- ypos[o[j - 1]] + 0.12 * ymax / 2.5
text(15.4, ypos, pname, col = "#333333", adj = 0, cex = 0.65)
dev.off()

# ---- Figure 2: triage conservatism, with perfect triage as the benchmark --
cs <- seq(0, 1, by = 0.25)
tri <- lapply(policies, function(pol) t(sapply(c(NA, cs), function(cc)
  evaluate_policy(pol, cc, reps = 100)$mean[c("pct_in_time", "pct_in_time_high")])))
names(tri) <- pname
lo <- floor(min(sapply(tri, min)) * 10) * 10
png("outputs/fig2_triage.png", width = 2000, height = 980, res = 200)
par(mfrow = c(1, 2), mar = c(4.5, 4.5, 3, 1), oma = c(0, 0, 2.8, 0), las = 1, bty = "n", col.axis = "#555555")
xp <- -0.3
for (j in 1:2) {
  ttl <- c("All students: first session within target", "High-need students: first session within 1 week")[j]
  plot(NA, xlim = c(xp - 0.08, 1.02), ylim = c(lo, 100), xaxt = "n",
       xlab = "Imperfect triage: share of borderline students routed up", ylab = "% of students",
       main = ttl, font.main = 1, cex.main = 0.9, cex.lab = 0.8)
  axis(1, at = c(xp, cs), labels = c("Perfect", paste0(cs * 100, "%")), cex.axis = 0.85)
  abline(v = -0.15, col = "#cccccc", lty = 3)
  abline(h = seq(lo, 100, 10), col = "#e6e6e6", lwd = 0.8)
  if (j == 2) { abline(h = 90, lty = 2, col = "#999999"); text(0.55, 90 - (100 - lo) * 0.035, "90% guardrail", adj = 0, cex = 0.6, col = "#777777") }
  for (k in pname) {
    lines(cs, 100 * tri[[k]][-1, j], col = cols[k], lwd = 2.2)
    points(cs, 100 * tri[[k]][-1, j], col = cols[k], pch = 16, cex = 0.8)
    points(xp, 100 * tri[[k]][1, j], col = cols[k], pch = 18, cex = 1.4)
  }
}
par(fig = c(0, 1, 0, 1), oma = c(0, 0, 0, 0), mar = c(0, 0, 0, 0), new = TRUE)
plot(0, 0, type = "n", bty = "n", xaxt = "n", yaxt = "n")
legend("top", legend = pname, col = cols, lwd = 2.2, pch = 16, bty = "n", cex = 0.7, ncol = 2)
dev.off()
cat("Done. See outputs/.\n")
