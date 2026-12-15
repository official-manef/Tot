//! Wire types shared by the WASM bridge and the Axum API. All fields are camelCase JSON.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    pub id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub tags: Vec<String>,
    /// `false` for deferred/split items: kept in history, excluded from ranking.
    #[serde(default = "yes")]
    pub active: bool,
}

fn yes() -> bool {
    true
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Outcome {
    A,
    B,
    Tie,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Decision {
    pub a: String,
    pub b: String,
    pub outcome: Outcome,
    /// Response time in milliseconds; 0 = unknown.
    #[serde(default)]
    pub rt_ms: u32,
    /// `duel` (normal question) or `probe` (checkpoint re-check).
    #[serde(default = "duel")]
    pub kind: String,
}

fn duel() -> String {
    "duel".into()
}

/// One this-or-that answer about values, e.g. "penting" beats "mendesak".
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ValueChoice {
    pub winner: String,
    pub loser: String,
    /// `true` once the user re-confirmed this value at a checkpoint: the prior gets stronger.
    #[serde(default)]
    pub confirmed: bool,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RankRequest {
    pub items: Vec<Item>,
    #[serde(default)]
    pub decisions: Vec<Decision>,
    #[serde(default)]
    pub values: Vec<ValueChoice>,
    /// Size of the "focus now" set (WIP limit). Default 3.
    #[serde(default = "three")]
    pub top_k: usize,
    /// Time the user is willing to spend answering, in seconds. Default 300.
    #[serde(default = "five_min")]
    pub budget_s: f64,
    /// Number of checkpoint cards already shown (they count against the budget).
    #[serde(default)]
    pub checkpoints_done: usize,
    /// Value pairs ("winner>loser") already asked at a checkpoint, so they are not repeated.
    #[serde(default)]
    pub asked_values: Vec<String>,
    /// Extra questions the user granted after the planned budget ran out.
    #[serde(default)]
    pub extra: usize,
}

fn three() -> usize {
    3
}
fn five_min() -> f64 {
    300.0
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RankedItem {
    pub id: String,
    pub rank: usize,
    pub mu: f64,
    pub sigma: f64,
    /// Score 0–100 for display (logistic of mu).
    pub score: f64,
    /// Probability that the item belongs to the top-k set.
    pub p_top: f64,
    /// 80% credible interval of the rank (1-based).
    pub rank_lo: usize,
    pub rank_hi: usize,
    pub comparisons: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Driver {
    pub tag: String,
    /// What the user's choices reveal, scaled to [-1, 1].
    pub revealed: f64,
    /// What the user said in onboarding, scaled to [-1, 1]; null when not asked.
    pub stated: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    tag = "kind"
)]
pub enum NextCard {
    /// A normal this-or-that question.
    Duel {
        a: String,
        b: String,
        reason: String,
    },
    /// Checkpoint: ask a past pair again (sides swapped) because it disagrees with the model.
    Recheck {
        a: String,
        b: String,
        reason: String,
    },
    /// Checkpoint: a preference cycle A>B>C>A; ask the weakest link again.
    Cycle {
        a: String,
        b: String,
        cycle: Vec<String>,
        reason: String,
    },
    /// Checkpoint: choices contradict a stated value; ask which one should rule.
    Values {
        stated_winner: String,
        stated_loser: String,
        revealed_gap: f64,
        reason: String,
    },
    /// Checkpoint with nothing to fix: show progress and let the user confirm the top-k.
    Confirm {
        top: Vec<String>,
        reason: String,
    },
    Done {
        reason: String,
    },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Budget {
    pub asked: usize,
    pub planned: usize,
    pub remaining: usize,
    pub est_seconds_per_question: f64,
    /// Information-theoretic number of questions for a full order: log2(n!)/bits-per-answer.
    pub full_order_questions: usize,
    /// Questions needed to settle only the top-k set (approximation).
    pub top_k_questions: usize,
    pub verdict: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RankResponse {
    pub ranking: Vec<RankedItem>,
    /// Probability that the top-k set is correct given the evidence (Monte Carlo).
    pub certainty: f64,
    /// Share of decisive answers that agree with the fitted order.
    pub consistency: f64,
    /// Number of re-checks whose answer flipped.
    pub flips: usize,
    pub tie_nu: f64,
    pub cycles: Vec<Vec<String>>,
    pub drivers: Vec<Driver>,
    pub next: NextCard,
    pub budget: Budget,
}

#[derive(Debug, Clone, Deserialize, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    /// "pagi" | "malam" | "" (unknown).
    #[serde(default)]
    pub chronotype: String,
    /// 0 = drained, 1 = energetic.
    #[serde(default = "half")]
    pub energy: f64,
    /// 0 = wants gentle reminders, 1 = wants to be challenged.
    #[serde(default = "half")]
    pub challenge: f64,
    /// 0 = moves on after failure, 1 = analyses/self-criticises after failure.
    #[serde(default = "half")]
    pub self_critic: f64,
    /// Free map for extra onboarding answers (kept for the UI).
    #[serde(default)]
    pub extra: BTreeMap<String, String>,
}

fn half() -> f64 {
    0.5
}
