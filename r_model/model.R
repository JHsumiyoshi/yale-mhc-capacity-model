# =====================================================================
# Yale MHC capacity simulation (MGT 809 final project)
# Weekly, stochastic, student-level simulation of one fall semester.
# Base R only (the 'parallel' package ships with R).
# Source this file, then call simulate() / evaluate_policy().
# =====================================================================

# ---------------------------------------------------------------------
# 1. Inputs. Source tags for every input are in params_table.csv:
#    [Yale] Yale-specific data, [Benchmark] external benchmark, [Assumption] modeling assumption
# ---------------------------------------------------------------------
default_params <- function() {
  list(
    weeks          = 15,                 # [Yale] fall semester length
    runoff_weeks   = 3,                  # extra weeks with no arrivals, only to measure waits of late arrivals
    base_arrivals  = 145,                # [Yale + Benchmark] ~1,000 students served per week at MHC (fall 2021)
                                         #   / ~6.9 appointments per client (CCMH 2025) = ~145 new students per week
    # [Assumption] demand by week: settle-in, normal, midterms (7-8), Thanksgiving (13), reading/finals (14-15)
    week_mult      = c(0.8, 0.8, 1, 1, 1, 1, 1.4, 1.4, 1.1, 1.1, 1.1, 1.1, 0.6, 1.4, 1.4),

    # [Assumption] true need mix (sums to 1). "High" = needs prompt, more intensive ongoing therapy.
    # Urgent crisis care, acute care and psychiatry are outside the model.
    p_high         = 0.10,
    p_std          = 0.45,
    p_low          = 0.45,
    p_borderline   = 0.20,               # [Assumption] share of ALL arrivals whose tier is unclear at triage
                                         #   (half truly Standard, half truly Low)

    clinician_hours = 1000,              # [Yale] MHC served over 1,000 students per week in fall 2021
    intake_hours    = 1,                 # [Assumption] hours per initial evaluation

    # [Benchmark-calibrated] course of care in weekly sessions; mix-weighted average plus the
    # evaluation = 6.85 appointments per student, matching CCMH's ~6.9 appointments per client
    weeks_high     = 9,
    weeks_std      = 6,
    weeks_low_ind  = 5,                  # low-need student who ends up in individual therapy
    weeks_group    = 5,
    duration_scale = 1,                  # multiplies all four course lengths (sensitivity analysis)

    # [Assumption] biweekly course: half the hours per week, stretched over this many times the weeks.
    #   1.5 -> 25% fewer sessions (rescheduling + less care); 2.0 -> same total sessions (rescheduling only)
    biweekly_stretch = 1.5,
    group_size       = 6,                # [Proposal] 5 to 8 students per group clinician hour
    group_accept     = 0.6,              # [Assumption] share offered group who accept

    # [Assumption] continuing caseload booked at week 1, finishing evenly over the first N weeks
    init_booked_hours = 650,
    init_booked_span  = 6,

    # [Yale] targets: evaluation within 2-4 weekdays, a therapist within a couple of weeks
    target_high    = 1,                  # weeks from asking for help to first therapy session
    target_other   = 3
  )
}

# ---------------------------------------------------------------------
# 2. Policy = the manager's decision variables
# ---------------------------------------------------------------------
#  reserve      : share of clinician hours protected for initial evaluations;
#                 ongoing care (individual + group) can never book into it
#  group_share  : share of clinician hours given to group therapy
#                 (0 = no group route; low-need students default to individual therapy)
#  biweekly     : TRUE = low-need students in individual therapy are seen every two weeks
#                 (High and Standard need always weekly)
# Scenario parameter (not a decision):
#  conservatism : NA = perfect triage (every student routed by true need);
#                 0-1 = imperfect triage, probability a borderline student is routed UP
make_policy <- function(name, reserve = 0, group_share = 0, biweekly = FALSE) {
  list(name = name, reserve = reserve, group_share = group_share, biweekly = biweekly)
}

baseline     <- make_policy("Baseline (status quo proxy)")       # everyone to weekly individual therapy
stepped_care <- make_policy("Stepped care", group_share = 0.053) # low need offered group (20 of 375 h in v1)
safeguarded  <- make_policy("Safeguarded (v1 recommendation)",   # v1: 15% reserve, same group share, biweekly
                            reserve = 0.15, group_share = 0.053, biweekly = TRUE)

# ---------------------------------------------------------------------
# 3. One simulated semester
# ---------------------------------------------------------------------
simulate <- function(policy, conservatism = NA, p = default_params(), seed = 1) {
  set.seed(seed)
  W  <- p$weeks + p$runoff_weeks
  wm <- c(p$week_mult, rep(0, p$runoff_weeks))
  H  <- p$clinician_hours
  group_hours <- policy$group_share * H

  # ---- arrivals and triage --------------------------------------------
  n_week  <- rpois(W, p$base_arrivals * wm)
  arrival <- rep(seq_len(W), n_week)
  N <- length(arrival)

  u <- runif(N)
  p_b_half <- p$p_borderline / 2
  true_tier  <- ifelse(u < p$p_high, "High",
                ifelse(u < p$p_high + p$p_std, "Std", "Low"))
  borderline <- (u >= p$p_high & u < p$p_high + p_b_half) |
                (u >= p$p_high + p$p_std & u < p$p_high + p$p_std + p_b_half)

  route_up <- runif(N) < ifelse(is.na(conservatism), 0, conservatism)
  triage_tier <- true_tier
  if (!is.na(conservatism)) triage_tier[borderline] <- ifelse(route_up[borderline], "Std", "Low")

  accepts <- runif(N) < p$group_accept
  path <- ifelse(triage_tier == "Low" & group_hours > 0 & accepts, "Group", "Ind")

  # course of care
  len <- function(x) pmax(1, round(x * p$duration_scale))
  base_len  <- ifelse(triage_tier == "High", len(p$weeks_high),
               ifelse(triage_tier == "Std",  len(p$weeks_std), len(p$weeks_low_ind)))
  weekly    <- (triage_tier != "Low") | !policy$biweekly
  ind_hours <- ifelse(weekly, 1, 0.5)
  ind_len   <- ifelse(weekly, base_len, ceiling(base_len * p$biweekly_stretch))
  sessions_planned <- ifelse(path == "Group", len(p$weeks_group), ind_hours * ind_len)
  sessions_full    <- ifelse(path == "Group", len(p$weeks_group), base_len)   # weekly-equivalent
  priority  <- triage_tier == "High"

  intake_wk <- rep(NA_integer_, N)
  start_wk  <- rep(NA_integer_, N)

  # ---- capacity state ---------------------------------------------------
  ongoing_cap <- H * (1 - policy$reserve) - group_hours
  seats <- floor(group_hours * p$group_size)
  act_hours <- rep(p$init_booked_hours / p$init_booked_span, p$init_booked_span)
  act_end   <- seq_len(p$init_booked_span)
  grp_end   <- integer(0)
  util <- numeric(W)
  intake_q <- integer(0); ind_q <- integer(0); grp_q <- integer(0)

  for (t in seq_len(W)) {
    keep <- act_end >= t; act_hours <- act_hours[keep]; act_end <- act_end[keep]
    grp_end <- grp_end[grp_end >= t]
    intake_q <- c(intake_q, which(arrival == t))

    booked <- sum(act_hours)
    used <- booked + group_hours

    # 1) freed hours first go to evaluated students waiting for therapy (High need first),
    #    as long as ongoing care stays under its cap
    ind_q <- ind_q[order(!priority[ind_q], intake_wk[ind_q], arrival[ind_q])]
    left  <- min(H - used, ongoing_cap - booked)
    k <- 0
    while (k < length(ind_q)) {
      i <- ind_q[k + 1]
      if (ind_hours[i] > left + 1e-9) break
      k <- k + 1
      left <- left - ind_hours[i]
      start_wk[i] <- t
      act_hours <- c(act_hours, ind_hours[i])
      act_end   <- c(act_end, t + ind_len[i] - 1)
      used <- used + ind_hours[i]
    }
    if (k > 0) ind_q <- ind_q[-seq_len(k)]

    # 2) group starts (rolling groups)
    free_seats <- seats - length(grp_end)
    grp_q <- grp_q[order(intake_wk[grp_q], arrival[grp_q])]
    n_g <- min(length(grp_q), max(free_seats, 0))
    if (n_g > 0) {
      g_ids <- grp_q[seq_len(n_g)]
      start_wk[g_ids] <- t
      grp_end <- c(grp_end, rep(t + len(p$weeks_group) - 1, n_g))
      grp_q <- grp_q[-seq_len(n_g)]
    }

    # 3) initial evaluations get the hours left (at least the reserve); need is unknown
    #    until the evaluation, so the intake queue is first come, first served
    intake_cap <- floor((H - used) / p$intake_hours)
    n_int <- min(length(intake_q), max(intake_cap, 0))
    done_int <- intake_q[seq_len(n_int)]
    if (n_int > 0) intake_q <- intake_q[-seq_len(n_int)]
    intake_wk[done_int] <- t
    used <- used + n_int * p$intake_hours

    # students evaluated this week can start therapy from next week
    ind_q <- c(ind_q, done_int[path[done_int] == "Ind"])
    grp_q <- c(grp_q, done_int[path[done_int] == "Group"])

    util[t] <- min(used, H) / H
  }

  students <- data.frame(
    id = seq_len(N), arrival, true_tier, triage_tier, borderline, path,
    sessions_planned, sessions_full, intake_wk, start_wk,
    stringsAsFactors = FALSE
  )
  list(students = students, util = util[seq_len(p$weeks)], params = p,
       policy = policy, conservatism = conservatism)
}

# ---------------------------------------------------------------------
# 4. Metrics for one run, in three groups
#    A. Timely access   B. Clinical appropriateness   C. Treatment effectiveness: NOT modeled
# ---------------------------------------------------------------------
run_metrics <- function(sim) {
  s <- sim$students; p <- sim$params
  s <- s[s$arrival <= p$weeks, ]
  horizon <- p$weeks + p$runoff_weeks
  wait <- ifelse(is.na(s$start_wk), horizon + 1 - s$arrival, s$start_wk - s$arrival)  # censored = lower bound
  target <- ifelse(s$triage_tier == "High", p$target_high, p$target_other)
  in_time <- !is.na(s$start_wk) & (s$start_wk - s$arrival) <= target
  hi <- s$triage_tier == "High"
  late  <- s$arrival >= 12
  early <- s$arrival <= 4
  c(
    students            = nrow(s),
    # A. timely access
    pct_in_time         = mean(in_time),
    pct_in_time_high    = if (any(hi)) mean(in_time[hi]) else NA,
    avg_wait            = mean(wait),
    avg_wait_early      = mean(wait[early]),
    avg_wait_late       = mean(wait[late]),
    avg_intake_wait     = mean(ifelse(is.na(s$intake_wk), horizon + 1 - s$arrival, s$intake_wk - s$arrival)),
    # B. clinical appropriateness (per semester)
    undertreated        = sum(s$borderline & s$true_tier == "Std" & s$triage_tier == "Low"),   # plan below need
    overtreated         = sum(s$borderline & s$true_tier == "Low" & s$triage_tier == "Std"),   # plan above need
    pct_sessions_cut    = 1 - sum(s$sessions_planned) / sum(s$sessions_full),                # biweekly care reduction
    # capacity
    utilization         = mean(sim$util)
  )
}

wait_by_week <- function(sim) {
  s <- sim$students; p <- sim$params
  s <- s[s$arrival <= p$weeks, ]
  horizon <- p$weeks + p$runoff_weeks
  wait <- ifelse(is.na(s$start_wk), horizon + 1 - s$arrival, s$start_wk - s$arrival)
  tapply(wait, factor(s$arrival, levels = seq_len(p$weeks)), mean)
}

# ---------------------------------------------------------------------
# 5. Monte Carlo with common random numbers (same seeds for every policy)
# ---------------------------------------------------------------------
n_cores <- function() if (.Platform$OS.type == "windows") 1L else getOption("mhc.cores", parallel::detectCores())

evaluate_policy <- function(policy, conservatism = NA, reps = 200, p = default_params()) {
  m <- parallel::mclapply(seq_len(reps), function(r) run_metrics(simulate(policy, conservatism, p, seed = r)),
                          mc.cores = n_cores())
  m <- do.call(cbind, m)
  list(mean = rowMeans(m, na.rm = TRUE), se = apply(m, 1, sd, na.rm = TRUE) / sqrt(reps))
}

evaluate_waits <- function(policy, conservatism = NA, reps = 200, p = default_params()) {
  w <- parallel::mclapply(seq_len(reps), function(r) wait_by_week(simulate(policy, conservatism, p, seed = r)),
                          mc.cores = n_cores())
  rowMeans(do.call(cbind, w), na.rm = TRUE)
}

# ---------------------------------------------------------------------
# 6. Grid search helpers (used by run_policy_search.R and run_sensitivity.R)
# ---------------------------------------------------------------------
HIGH_GUARDRAIL <- 0.90   # at least 90% of high-need students start therapy within 1 week
TOLERANCE      <- 0.01   # policies within 1 point of the best share seen in time count as ties

policy_grid <- function() expand.grid(
  reserve     = c(0, 0.10, 0.125, 0.15, 0.175, 0.20, 0.25),
  group_share = seq(0, 0.10, by = 0.01),
  biweekly    = c(FALSE, TRUE)
)

run_grid <- function(conservatism = NA, reps = 100, p = default_params()) {
  g <- policy_grid()
  res <- lapply(seq_len(nrow(g)), function(k) {
    pol <- make_policy("grid", g$reserve[k], g$group_share[k], g$biweekly[k])
    data.frame(g[k, ], conservatism = conservatism, t(evaluate_policy(pol, conservatism, reps, p)$mean))
  })
  do.call(rbind, res)
}

# best policy: meet the high-need guardrail; within 1 point of the best share seen in time;
# among ties prefer the smallest change from today (weekly, then less reserve, then less group)
pick_best <- function(d) {
  ok <- d[d$pct_in_time_high >= HIGH_GUARDRAIL, ]
  if (nrow(ok) == 0) ok <- d[d$pct_in_time_high == max(d$pct_in_time_high), ]
  ok <- ok[ok$pct_in_time >= max(ok$pct_in_time) - TOLERANCE, ]
  ok[order(ok$biweekly, ok$reserve, ok$group_share), ][1, ]
}

scenario_label <- function(cc) ifelse(is.na(cc), "Perfect triage", paste0(round(100 * cc), "% routed up"))
