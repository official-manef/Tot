//! Bayesian Bradley–Terry–Davidson ranking with active question selection.
//!
//! Model. Each active item i has a latent priority θᵢ. For a question (i, j) with
//! d = θᵢ − θⱼ the Davidson (1970) extension of Bradley–Terry gives
//!   P(i) = e^{d/2} / D,  P(j) = e^{−d/2} / D,  P(tie) = ν / D,  D = e^{d/2} + e^{−d/2} + ν.
//! The log-likelihood is concave in θ, so with a Gaussian prior the posterior mode is
//! unique. We find it with Newton's method and approximate the posterior by a Gaussian
//! (Laplace): Σ = H⁻¹ where H is the negative Hessian. Everything is recomputed from the
//! stored decisions, so undo, edits and "clarify" are exact: drop a decision and refit.
//!
//! Evidence weight. A fast answer carries more information than a slow one (drift–
//! diffusion models of choice: decision time falls as the value difference grows).
//! Each decision is weighted w ∈ [0.6, 1.4] by its response time relative to the
//! user's own median, never by absolute speed.
//!
//! Prior. Stated values from onboarding (e.g. "penting" over "mendesak") shift the prior
//! mean of items carrying those tags. Revealed choices dominate as evidence accumulates.

use crate::linalg::{Mat, chol_inverse, cholesky, zeros};
use crate::rng::Rng;
use crate::types::*;
use std::collections::{BTreeMap, BTreeSet, HashMap};

const PRIOR_SD: f64 = 2.0;
const SAMPLES: usize = 400;
pub const CHECKPOINT_EVERY: usize = 5;

pub struct Fit {
    pub ids: Vec<String>,
    pub mu: Vec<f64>,
    pub cov: Mat,
    pub nu: f64,
    pub weights: Vec<f64>,
    /// Decisions mapped to (index a, index b, y) with y = +1 a, 0 tie, −1 b; None = item inactive.
    pub mapped: Vec<Option<(usize, usize, f64)>>,
}

/// log D(d) derivatives: g = d/dd log D, h = d²/dd² log D (> 0).
fn gh(d: f64, nu: f64) -> (f64, f64, f64) {
    let a = (d / 2.0).exp();
    let b = (-d / 2.0).exp();
    let den = a + b + nu;
    let g = (a - b) / (2.0 * den);
    let h = ((a + b) / 4.0 * den - (a - b).powi(2) / 4.0) / (den * den);
    (g, h, den)
}

/// Outcome probabilities (i wins, tie, j wins) for difference d.
pub fn outcome_probs(d: f64, nu: f64) -> (f64, f64, f64) {
    let a = (d / 2.0).exp();
    let b = (-d / 2.0).exp();
    let den = a + b + nu;
    (a / den, nu / den, b / den)
}

fn median(v: &mut [f64]) -> f64 {
    if v.is_empty() {
        return 0.0;
    }
    v.sort_by(|a, b| a.total_cmp(b));
    let m = v.len() / 2;
    if v.len() % 2 == 1 {
        v[m]
    } else {
        (v[m - 1] + v[m]) / 2.0
    }
}

/// Response-time weights: logistic in log(median/rt), bounded to [0.6, 1.4].
pub fn rt_weights(decisions: &[Decision]) -> Vec<f64> {
    let mut rts: Vec<f64> = decisions
        .iter()
        .filter(|d| d.rt_ms > 0)
        .map(|d| d.rt_ms as f64)
        .collect();
    let med = median(&mut rts);
    decisions
        .iter()
        .map(|d| {
            if d.rt_ms == 0 || med <= 0.0 {
                1.0
            } else {
                let z = (med / d.rt_ms as f64).ln() / 0.5;
                0.6 + 0.8 / (1.0 + (-z).exp())
            }
        })
        .collect()
}

/// Davidson tie parameter from the observed tie rate: for equal items P(tie) = ν/(2+ν).
pub fn estimate_nu(decisions: &[Decision]) -> f64 {
    let n = decisions.len() as f64;
    let t = decisions
        .iter()
        .filter(|d| d.outcome == Outcome::Tie)
        .count() as f64;
    let p = (t + 0.5) / (n + 2.0);
    (2.0 * p / (1.0 - p)).clamp(0.15, 2.0)
}

/// Prior mean per item from stated values. Each value choice gives the winner tag +1 and
/// the loser tag −0.5; confirmed choices count double. Scaled by β = 0.35.
pub fn prior_means(items: &[&Item], values: &[ValueChoice]) -> Vec<f64> {
    let tw = stated_tag_weights(values);
    items
        .iter()
        .map(|it| {
            0.35 * it
                .tags
                .iter()
                .map(|t| tw.get(t).copied().unwrap_or(0.0))
                .sum::<f64>()
        })
        .collect()
}

pub fn stated_tag_weights(values: &[ValueChoice]) -> BTreeMap<String, f64> {
    let mut tw: BTreeMap<String, f64> = BTreeMap::new();
    for v in values {
        let k = if v.confirmed { 2.0 } else { 1.0 };
        *tw.entry(v.winner.clone()).or_default() += k;
        *tw.entry(v.loser.clone()).or_default() -= 0.5 * k;
    }
    let max = tw.values().fold(0.0_f64, |m, v| m.max(v.abs()));
    if max > 0.0 {
        tw.values_mut().for_each(|v| *v /= max);
    }
    tw
}

pub fn fit(items: &[Item], decisions: &[Decision], values: &[ValueChoice]) -> Fit {
    let active: Vec<&Item> = items.iter().filter(|i| i.active).collect();
    let n = active.len();
    let ids: Vec<String> = active.iter().map(|i| i.id.clone()).collect();
    let index: HashMap<&str, usize> = ids
        .iter()
        .enumerate()
        .map(|(k, id)| (id.as_str(), k))
        .collect();
    let nu = estimate_nu(decisions);
    let weights = rt_weights(decisions);
    let mapped: Vec<Option<(usize, usize, f64)>> = decisions
        .iter()
        .map(|d| {
            let (ia, ib) = (index.get(d.a.as_str())?, index.get(d.b.as_str())?);
            if ia == ib {
                return None;
            }
            let y = match d.outcome {
                Outcome::A => 1.0,
                Outcome::Tie => 0.0,
                Outcome::B => -1.0,
            };
            Some((*ia, *ib, y))
        })
        .collect();
    let mu0 = prior_means(&active, values);
    let lambda = 1.0 / (PRIOR_SD * PRIOR_SD);
    let mut theta = mu0.clone();
    let mut hess = zeros(n);

    let objective = |th: &[f64]| -> f64 {
        let mut f = 0.0;
        for k in 0..n {
            f -= 0.5 * lambda * (th[k] - mu0[k]).powi(2);
        }
        for (m, w) in mapped.iter().zip(&weights) {
            if let Some((i, j, y)) = m {
                let d = th[*i] - th[*j];
                let (_, _, den) = gh(d, nu);
                f += w * (y * d / 2.0 - den.ln());
            }
        }
        f
    };

    for _ in 0..60 {
        let mut grad: Vec<f64> = (0..n).map(|k| -lambda * (theta[k] - mu0[k])).collect();
        hess = zeros(n);
        for (k, row) in hess.iter_mut().enumerate() {
            row[k] = lambda;
        }
        for (m, w) in mapped.iter().zip(&weights) {
            if let Some((i, j, y)) = m {
                let d = theta[*i] - theta[*j];
                let (g, h, _) = gh(d, nu);
                let s = w * (y / 2.0 - g);
                grad[*i] += s;
                grad[*j] -= s;
                let wh = w * h;
                hess[*i][*i] += wh;
                hess[*j][*j] += wh;
                hess[*i][*j] -= wh;
                hess[*j][*i] -= wh;
            }
        }
        if n == 0 {
            break;
        }
        let l = cholesky(&hess);
        let step = crate::linalg::chol_solve(&l, &grad);
        let norm = step.iter().fold(0.0_f64, |m, v| m.max(v.abs()));
        let mut t = if norm > 2.0 { 2.0 / norm } else { 1.0 };
        let f0 = objective(&theta);
        loop {
            let cand: Vec<f64> = theta.iter().zip(&step).map(|(a, b)| a + t * b).collect();
            if objective(&cand) >= f0 - 1e-12 || t < 1e-4 {
                theta = cand;
                break;
            }
            t /= 2.0;
        }
        if norm * t < 1e-9 {
            break;
        }
    }
    let cov = if n == 0 {
        zeros(0)
    } else {
        chol_inverse(&cholesky(&hess))
    };
    Fit {
        ids,
        mu: theta,
        cov,
        nu,
        weights,
        mapped,
    }
}

/// Draws posterior samples of θ and returns, per sample, the rank of every item (0-based).
fn sample_ranks(fit: &Fit, seed: u64) -> Vec<Vec<usize>> {
    let n = fit.ids.len();
    if n == 0 {
        return vec![];
    }
    let l = cholesky(&fit.cov);
    let mut rng = Rng::new(seed);
    let mut out = Vec::with_capacity(SAMPLES);
    let mut z = vec![0.0; n];
    for _ in 0..SAMPLES {
        z.iter_mut().for_each(|v| *v = rng.normal());
        let th: Vec<f64> = (0..n)
            .map(|i| fit.mu[i] + (0..=i).map(|k| l[i][k] * z[k]).sum::<f64>())
            .collect();
        let mut order: Vec<usize> = (0..n).collect();
        order.sort_by(|a, b| th[*b].total_cmp(&th[*a]));
        let mut rank = vec![0; n];
        for (r, i) in order.iter().enumerate() {
            rank[*i] = r;
        }
        out.push(rank);
    }
    out
}

fn ln_factorial_bits(n: usize) -> f64 {
    (2..=n).map(|k| (k as f64).log2()).sum()
}

/// Directed 3-cycles in the decisive answers (a beat b, b beat c, c beat a).
pub fn find_cycles(fit: &Fit) -> Vec<Vec<usize>> {
    let n = fit.ids.len();
    let mut net = vec![vec![0.0_f64; n]; n];
    for (m, w) in fit.mapped.iter().zip(&fit.weights) {
        if let Some((i, j, y)) = m {
            net[*i][*j] += w * y;
            net[*j][*i] -= w * y;
        }
    }
    let beats = |a: usize, b: usize| net[a][b] > 0.05;
    let mut cycles = vec![];
    for a in 0..n {
        for b in 0..n {
            if !beats(a, b) {
                continue;
            }
            for c in 0..n {
                if a < b && a < c && beats(b, c) && beats(c, a) {
                    cycles.push(vec![a, b, c]);
                }
            }
        }
    }
    cycles
}

/// Expected information from asking (i, j): ½·ln(1 + s²·h(m)) where d ~ N(m, s²).
fn info_gain(fit: &Fit, i: usize, j: usize) -> f64 {
    let m = fit.mu[i] - fit.mu[j];
    let s2 = (fit.cov[i][i] + fit.cov[j][j] - 2.0 * fit.cov[i][j]).max(1e-9);
    let (_, h, _) = gh(m, fit.nu);
    0.5 * (1.0 + s2 * h).ln()
}

fn revealed_drivers(items: &[Item], fit: &Fit, values: &[ValueChoice]) -> Vec<Driver> {
    // Ridge regression of the fitted priorities on tag indicators (λ = 1).
    let by_id: HashMap<&str, &Item> = items.iter().map(|i| (i.id.as_str(), i)).collect();
    let mut tags: BTreeSet<String> = BTreeSet::new();
    let mut counts: BTreeMap<String, usize> = BTreeMap::new();
    for id in &fit.ids {
        for t in &by_id[id.as_str()].tags {
            *counts.entry(t.clone()).or_default() += 1;
        }
    }
    for (t, c) in &counts {
        if *c >= 1 && *c < fit.ids.len() {
            tags.insert(t.clone());
        }
    }
    let tags: Vec<String> = tags.into_iter().collect();
    let p = tags.len();
    let stated = stated_tag_weights(values);
    if p == 0 {
        return vec![];
    }
    let mean_mu = fit.mu.iter().sum::<f64>() / fit.mu.len().max(1) as f64;
    let mut xtx = zeros(p);
    let mut xty = vec![0.0; p];
    for (k, id) in fit.ids.iter().enumerate() {
        let it = by_id[id.as_str()];
        let x: Vec<f64> = tags
            .iter()
            .map(|t| if it.tags.contains(t) { 1.0 } else { 0.0 })
            .collect();
        for a in 0..p {
            xty[a] += x[a] * (fit.mu[k] - mean_mu);
            for b in 0..p {
                xtx[a][b] += x[a] * x[b];
            }
        }
    }
    for (a, row) in xtx.iter_mut().enumerate() {
        row[a] += 1.0;
    }
    let w = crate::linalg::chol_solve(&cholesky(&xtx), &xty);
    let max = w.iter().fold(0.0_f64, |m, v| m.max(v.abs())).max(0.5);
    let mut out: Vec<Driver> = tags
        .iter()
        .zip(w)
        .map(|(t, v)| Driver {
            tag: t.clone(),
            revealed: (v / max).clamp(-1.0, 1.0),
            stated: stated.get(t).copied(),
        })
        .collect();
    out.sort_by(|a, b| b.revealed.total_cmp(&a.revealed));
    out
}

pub fn analyze(req: &RankRequest) -> RankResponse {
    let fit = fit(&req.items, &req.decisions, &req.values);
    let n = fit.ids.len();
    let k = req.top_k.clamp(1, n.max(1));
    let samples = sample_ranks(&fit, 0xC0FFEE ^ req.decisions.len() as u64);

    let mut order: Vec<usize> = (0..n).collect();
    order.sort_by(|a, b| {
        let d = fit.mu[*b] - fit.mu[*a];
        if d.abs() < 1e-9 {
            a.cmp(b)
        } else {
            d.total_cmp(&0.0)
        }
    });
    let point_top: BTreeSet<usize> = order.iter().take(k).copied().collect();

    let mut comparisons = vec![0usize; n];
    for (i, j, _) in fit.mapped.iter().flatten() {
        comparisons[*i] += 1;
        comparisons[*j] += 1;
    }

    let mut p_top = vec![0.0; n];
    let mut same_top = 0usize;
    let mut ranks_per_item: Vec<Vec<usize>> = vec![Vec::with_capacity(samples.len()); n];
    for s in &samples {
        let top: BTreeSet<usize> = (0..n).filter(|i| s[*i] < k).collect();
        if top == point_top {
            same_top += 1;
        }
        for i in 0..n {
            if s[i] < k {
                p_top[i] += 1.0;
            }
            ranks_per_item[i].push(s[i]);
        }
    }
    let ns = samples.len().max(1) as f64;
    p_top.iter_mut().for_each(|v| *v /= ns);
    let certainty = if n <= k { 1.0 } else { same_top as f64 / ns };

    let ranking: Vec<RankedItem> = order
        .iter()
        .enumerate()
        .map(|(r, &i)| {
            let mut rs = ranks_per_item[i].clone();
            rs.sort_unstable();
            let q = |p: f64| {
                rs.get(((rs.len() as f64 - 1.0) * p).round() as usize)
                    .copied()
                    .unwrap_or(r)
            };
            RankedItem {
                id: fit.ids[i].clone(),
                rank: r + 1,
                mu: fit.mu[i],
                sigma: fit.cov[i][i].sqrt(),
                score: 100.0 / (1.0 + (-fit.mu[i]).exp()),
                p_top: p_top[i],
                rank_lo: q(0.1) + 1,
                rank_hi: q(0.9) + 1,
                comparisons: comparisons[i],
            }
        })
        .collect();

    // Consistency: decisive answers that agree with the fitted order.
    let (mut agree, mut decisive) = (0.0, 0.0);
    for (m, w) in fit.mapped.iter().zip(&fit.weights) {
        if let Some((i, j, y)) = m
            && *y != 0.0
        {
            decisive += w;
            if (fit.mu[*i] - fit.mu[*j]) * y > 0.0 {
                agree += w;
            }
        }
    }
    let consistency = if decisive > 0.0 {
        agree / decisive
    } else {
        1.0
    };
    let flips = count_flips(&req.decisions);

    let cycles_idx = find_cycles(&fit);
    let cycles: Vec<Vec<String>> = cycles_idx
        .iter()
        .map(|c| c.iter().map(|i| fit.ids[*i].clone()).collect())
        .collect();
    let drivers = revealed_drivers(&req.items, &fit, &req.values);

    // Budget.
    let asked = req.decisions.len();
    let mut rts: Vec<f64> = req
        .decisions
        .iter()
        .rev()
        .take(9)
        .filter(|d| d.rt_ms > 0)
        .map(|d| d.rt_ms as f64 / 1000.0)
        .collect();
    let est = if rts.is_empty() {
        7.0
    } else {
        median(&mut rts).clamp(2.0, 30.0) + 1.0
    };
    // Each block of 5 questions is followed by one checkpoint (~1.5 questions of time).
    let per_block = CHECKPOINT_EVERY as f64 * est + 1.5 * est;
    let planned =
        ((req.budget_s / per_block) * CHECKPOINT_EVERY as f64).floor() as usize + req.extra;
    let bits_per_answer = 3f64.log2() * 0.55; // practical efficiency of a 3-way answer
    let full_order = (ln_factorial_bits(n) / bits_per_answer).ceil() as usize;
    let top_bits = if n > k {
        // choose which k are on top, plus their internal order
        ln_factorial_bits(n) - ln_factorial_bits(n - k)
    } else {
        ln_factorial_bits(n)
    };
    let top_k_q = ((top_bits / bits_per_answer).ceil() as usize).max(n.saturating_sub(1));
    let verdict = if planned >= full_order {
        "cukup untuk urutan lengkap"
    } else if planned >= top_k_q {
        "cukup untuk menentukan fokus teratas"
    } else {
        "hanya urutan kasar; tambah waktu atau kurangi item"
    };
    let budget = Budget {
        asked,
        planned,
        remaining: planned.saturating_sub(asked),
        est_seconds_per_question: est,
        full_order_questions: full_order,
        top_k_questions: top_k_q,
        verdict: verdict.into(),
    };

    let next = choose_next(
        req,
        &fit,
        &order,
        k,
        certainty,
        &comparisons,
        &p_top,
        &cycles_idx,
        &drivers,
        &budget,
    );

    RankResponse {
        ranking,
        certainty,
        consistency,
        flips,
        tie_nu: fit.nu,
        cycles,
        drivers,
        next,
        budget,
    }
}

fn count_flips(decisions: &[Decision]) -> usize {
    let mut last: HashMap<(String, String), f64> = HashMap::new();
    let mut flips = 0;
    for d in decisions {
        let (key, y) = if d.a < d.b {
            ((d.a.clone(), d.b.clone()), 1.0)
        } else {
            ((d.b.clone(), d.a.clone()), -1.0)
        };
        let v = match d.outcome {
            Outcome::A => y,
            Outcome::B => -y,
            Outcome::Tie => 0.0,
        };
        if d.kind == "probe"
            && let Some(prev) = last.get(&key)
            && prev * v < 0.0
        {
            flips += 1;
        }
        last.insert(key, v);
    }
    flips
}

#[allow(clippy::too_many_arguments)]
fn choose_next(
    req: &RankRequest,
    fit: &Fit,
    order: &[usize],
    k: usize,
    certainty: f64,
    comparisons: &[usize],
    p_top: &[f64],
    cycles: &[Vec<usize>],
    drivers: &[Driver],
    budget: &Budget,
) -> NextCard {
    let n = fit.ids.len();
    if n < 2 {
        return NextCard::Done {
            reason: "Butuh minimal dua item aktif untuk dibandingkan.".into(),
        };
    }
    let asked = req.decisions.len();
    let all_seen = comparisons.iter().all(|c| *c > 0);
    let due = asked > 0 && asked / CHECKPOINT_EVERY > req.checkpoints_done;

    if due {
        if let Some(card) = checkpoint(req, fit, cycles, drivers) {
            return card;
        }
        return NextCard::Confirm {
            top: order.iter().take(k).map(|i| fit.ids[*i].clone()).collect(),
            reason: format!(
                "Jeda verifikasi: pilihanmu konsisten. Yakin {} teratas ini sudah benar?",
                k.min(n)
            ),
        };
    }

    let converged = all_seen && asked + 1 >= n && certainty >= 0.9;
    if converged {
        return NextCard::Done {
            reason: format!("Urutan teratas sudah {:.0}% yakin.", certainty * 100.0),
        };
    }
    if budget.remaining == 0 && asked > 0 {
        return NextCard::Done {
            reason: "Waktu yang kamu pilih sudah habis. Tambah pertanyaan kalau mau lebih yakin."
                .into(),
        };
    }

    // Active selection over all unordered pairs.
    let mut seen_pair: HashMap<(usize, usize), usize> = HashMap::new();
    for (i, j, _) in fit.mapped.iter().flatten() {
        *seen_pair.entry((*i.min(j), *i.max(j))).or_default() += 1;
    }
    let recent: BTreeSet<usize> = fit
        .mapped
        .iter()
        .rev()
        .take(1)
        .flatten()
        .flat_map(|(i, j, _)| [*i, *j])
        .collect();
    let rank_of: Vec<usize> = {
        let mut r = vec![0; n];
        for (pos, i) in order.iter().enumerate() {
            r[*i] = pos;
        }
        r
    };
    let mut best: Option<(f64, usize, usize)> = None;
    for i in 0..n {
        for j in i + 1..n {
            let mut s = info_gain(fit, i, j);
            // Relevance: the top-k set and its boundary matter most.
            let near = (rank_of[i].min(rank_of[j]) as f64 - k as f64).abs();
            s *= 0.25 + p_top[i].max(p_top[j]) + 0.5 / (1.0 + near);
            if comparisons[i] == 0 || comparisons[j] == 0 {
                s *= 1.8; // coverage first: every item must appear once
            }
            if let Some(c) = seen_pair.get(&(i, j)) {
                s *= 0.3_f64.powi(*c as i32);
            }
            if recent.contains(&i) || recent.contains(&j) {
                s *= 0.55; // variety: avoid showing the same card twice in a row
            }
            if best.is_none_or(|(b, _, _)| s > b + 1e-12) {
                best = Some((s, i, j));
            }
        }
    }
    let (_, i, j) = best.expect("n >= 2");
    // Position balance: the item shown on the left more often goes right.
    let left_count = |x: usize| {
        req.decisions.iter().filter(|d| d.a == fit.ids[x]).count() as i64
            - req.decisions.iter().filter(|d| d.b == fit.ids[x]).count() as i64
    };
    let (a, b) = if left_count(i) > left_count(j) {
        (j, i)
    } else {
        (i, j)
    };
    let reason = if comparisons[a] == 0 || comparisons[b] == 0 {
        "Item ini belum pernah dibandingkan."
    } else if rank_of[a].min(rank_of[b]) < k && rank_of[a].max(rank_of[b]) >= k {
        "Ini menentukan siapa yang masuk fokus teratas."
    } else if rank_of[a].max(rank_of[b]) < k {
        "Menentukan urutan di dalam fokus teratas."
    } else {
        "Pasangan ini paling banyak mengurangi ketidakpastian."
    };
    NextCard::Duel {
        a: fit.ids[a].clone(),
        b: fit.ids[b].clone(),
        reason: reason.into(),
    }
}

/// Checkpoint priority: value conflict → preference cycle → most surprising past answer.
fn checkpoint(
    req: &RankRequest,
    fit: &Fit,
    cycles: &[Vec<usize>],
    drivers: &[Driver],
) -> Option<NextCard> {
    // 1. Stated value contradicted by revealed choices.
    let rev: HashMap<&str, f64> = drivers
        .iter()
        .map(|d| (d.tag.as_str(), d.revealed))
        .collect();
    let mut worst: Option<(f64, &ValueChoice)> = None;
    for v in &req.values {
        let key = format!("{}>{}", v.winner, v.loser);
        if v.confirmed || req.asked_values.contains(&key) {
            continue;
        }
        if let (Some(w), Some(l)) = (rev.get(v.winner.as_str()), rev.get(v.loser.as_str())) {
            let gap = l - w;
            if gap > 0.3 && worst.is_none_or(|(g, _)| gap > g) {
                worst = Some((gap, v));
            }
        }
    }
    if let Some((gap, v)) = worst {
        return Some(NextCard::Values {
            stated_winner: v.winner.clone(),
            stated_loser: v.loser.clone(),
            revealed_gap: gap,
            reason: format!(
                "Kamu bilang \"{}\" lebih utama dari \"{}\", tapi pilihanmu condong ke \"{}\".",
                v.winner, v.loser, v.loser
            ),
        });
    }

    // 2. A preference cycle: re-ask its least supported link.
    if let Some(c) = cycles.first() {
        let links = [(c[0], c[1]), (c[1], c[2]), (c[2], c[0])];
        let (wi, wj) = links
            .iter()
            .copied()
            .min_by(|x, y| (fit.mu[x.0] - fit.mu[x.1]).total_cmp(&(fit.mu[y.0] - fit.mu[y.1])))
            .unwrap();
        return Some(NextCard::Cycle {
            a: fit.ids[wj].clone(),
            b: fit.ids[wi].clone(),
            cycle: c.iter().map(|i| fit.ids[*i].clone()).collect(),
            reason: "Pilihanmu berputar (A > B > C > A). Satu pertanyaan untuk meluruskannya."
                .into(),
        });
    }

    // 3. The answer the current model finds least plausible (surprise = −ln P).
    let mut most: Option<(f64, usize)> = None;
    for (idx, m) in fit.mapped.iter().enumerate() {
        if let Some((i, j, y)) = m {
            if req.decisions[idx].kind == "probe" {
                continue;
            }
            let (pa, pt, pb) = outcome_probs(fit.mu[*i] - fit.mu[*j], fit.nu);
            let p = if *y > 0.0 {
                pa
            } else if *y < 0.0 {
                pb
            } else {
                pt
            };
            let surprise = -p.ln();
            let already = req.decisions[idx + 1..].iter().any(|d| {
                d.kind == "probe"
                    && ((d.a == req.decisions[idx].a && d.b == req.decisions[idx].b)
                        || (d.a == req.decisions[idx].b && d.b == req.decisions[idx].a))
            });
            if !already && surprise > 1.0 && most.is_none_or(|(s, _)| surprise > s) {
                most = Some((surprise, idx));
            }
        }
    }
    most.map(|(_, idx)| {
        let d = &req.decisions[idx];
        NextCard::Recheck {
            // Sides swapped to cancel left/right bias.
            a: d.b.clone(),
            b: d.a.clone(),
            reason: "Jawaban ini berbeda dari pola pilihanmu yang lain. Cek sekali lagi.".into(),
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn item(id: &str, tags: &[&str]) -> Item {
        Item {
            id: id.into(),
            title: id.into(),
            tags: tags.iter().map(|s| s.to_string()).collect(),
            active: true,
        }
    }
    fn dec(a: &str, b: &str, o: Outcome) -> Decision {
        Decision {
            a: a.into(),
            b: b.into(),
            outcome: o,
            rt_ms: 0,
            kind: "duel".into(),
        }
    }
    fn req(items: Vec<Item>, decisions: Vec<Decision>) -> RankRequest {
        RankRequest {
            items,
            decisions,
            values: vec![],
            top_k: 2,
            budget_s: 300.0,
            checkpoints_done: 99,
            asked_values: vec![],
            extra: 0,
        }
    }

    #[test]
    fn recovers_a_consistent_order() {
        let items = vec![
            item("a", &[]),
            item("b", &[]),
            item("c", &[]),
            item("d", &[]),
        ];
        let ds = vec![
            dec("a", "b", Outcome::A),
            dec("b", "c", Outcome::A),
            dec("c", "d", Outcome::A),
            dec("a", "c", Outcome::A),
            dec("b", "d", Outcome::A),
            dec("a", "d", Outcome::A),
        ];
        let r = analyze(&req(items, ds));
        let ids: Vec<&str> = r.ranking.iter().map(|x| x.id.as_str()).collect();
        assert_eq!(ids, ["a", "b", "c", "d"]);
        assert!((r.consistency - 1.0).abs() < 1e-12);
    }

    #[test]
    fn ties_keep_items_close_and_symmetric() {
        let items = vec![item("a", &[]), item("b", &[])];
        let r = analyze(&req(items, vec![dec("a", "b", Outcome::Tie)]));
        assert!((r.ranking[0].mu - r.ranking[1].mu).abs() < 1e-9);
    }

    #[test]
    fn detects_cycle_and_asks_about_it_at_checkpoint() {
        let items = vec![item("a", &[]), item("b", &[]), item("c", &[])];
        let ds = vec![
            dec("a", "b", Outcome::A),
            dec("b", "c", Outcome::A),
            dec("c", "a", Outcome::A),
            dec("a", "b", Outcome::A),
            dec("b", "c", Outcome::A),
        ];
        let mut r = req(items, ds);
        r.checkpoints_done = 0;
        let out = analyze(&r);
        assert_eq!(out.cycles.len(), 1);
        assert!(matches!(out.next, NextCard::Cycle { .. }));
    }

    #[test]
    fn first_questions_cover_unseen_items() {
        let items: Vec<Item> = (0..6).map(|i| item(&format!("i{i}"), &[])).collect();
        let r = analyze(&req(items, vec![dec("i0", "i1", Outcome::A)]));
        match r.next {
            NextCard::Duel { a, b, .. } => {
                assert!(a != "i0" && a != "i1" || b != "i0" && b != "i1");
            }
            other => panic!("expected duel, got {other:?}"),
        }
    }

    #[test]
    fn fast_answers_weigh_more_than_slow_ones() {
        let mut ds = vec![
            dec("a", "b", Outcome::A),
            dec("c", "d", Outcome::A),
            dec("e", "f", Outcome::A),
        ];
        ds[0].rt_ms = 1500;
        ds[1].rt_ms = 4000;
        ds[2].rt_ms = 12000;
        let w = rt_weights(&ds);
        assert!(w[0] > w[1] && w[1] > w[2]);
        assert!(w.iter().all(|v| (0.6..=1.4).contains(v)));
    }

    #[test]
    fn value_conflict_triggers_values_checkpoint() {
        let items = vec![
            item("u1", &["mendesak"]),
            item("u2", &["mendesak"]),
            item("p1", &["penting"]),
            item("p2", &["penting"]),
        ];
        let ds = vec![
            dec("u1", "p1", Outcome::A),
            dec("u2", "p2", Outcome::A),
            dec("u1", "p2", Outcome::A),
            dec("u2", "p1", Outcome::A),
            dec("p1", "p2", Outcome::A),
        ];
        let mut r = req(items, ds);
        r.checkpoints_done = 0;
        r.values = vec![ValueChoice {
            winner: "penting".into(),
            loser: "mendesak".into(),
            confirmed: false,
        }];
        let out = analyze(&r);
        assert!(
            matches!(out.next, NextCard::Values { .. }),
            "{:?}",
            out.next
        );
    }

    #[test]
    fn budget_scales_with_time() {
        let items: Vec<Item> = (0..8).map(|i| item(&format!("i{i}"), &[])).collect();
        let mut short = req(items.clone(), vec![]);
        short.budget_s = 60.0;
        let mut long = req(items, vec![]);
        long.budget_s = 600.0;
        assert!(analyze(&long).budget.planned > analyze(&short).budget.planned);
    }

    #[test]
    fn simulated_user_converges_to_truth() {
        // A noisy simulated person with a true order; the engine should find the top 3.
        let n = 10;
        let items: Vec<Item> = (0..n).map(|i| item(&format!("t{i}"), &[])).collect();
        let truth: Vec<f64> = (0..n).map(|i| (n - i) as f64 * 0.6).collect();
        let mut rng = Rng::new(7);
        let mut r = req(items, vec![]);
        r.top_k = 3;
        r.budget_s = 10_000.0;
        for _ in 0..40 {
            let out = analyze(&r);
            let (a, b) = match out.next {
                NextCard::Duel { a, b, .. }
                | NextCard::Recheck { a, b, .. }
                | NextCard::Cycle { a, b, .. } => (a, b),
                NextCard::Done { .. } => break,
                _ => {
                    r.checkpoints_done += 1;
                    continue;
                }
            };
            if r.decisions.len() / CHECKPOINT_EVERY > r.checkpoints_done {
                r.checkpoints_done += 1;
            }
            let ia: usize = a[1..].parse().unwrap();
            let ib: usize = b[1..].parse().unwrap();
            let (pa, pt, _) = outcome_probs(truth[ia] - truth[ib], 0.5);
            let u = rng.uniform();
            let o = if u < pa {
                Outcome::A
            } else if u < pa + pt {
                Outcome::Tie
            } else {
                Outcome::B
            };
            r.decisions.push(dec(&a, &b, o));
        }
        let out = analyze(&r);
        let top: BTreeSet<&str> = out.ranking.iter().take(3).map(|x| x.id.as_str()).collect();
        let hits = ["t0", "t1", "t2"]
            .iter()
            .filter(|t| top.contains(*t))
            .count();
        assert!(
            hits >= 2,
            "top3 {top:?} after {} questions",
            r.decisions.len()
        );
    }
}
