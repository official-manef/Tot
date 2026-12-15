//! Focus rhythm, break rules, project switching and coaching tone.
//!
//! The rules are deterministic and explainable. Each output carries a `reason` so the UI
//! can show why the coach suggests something. Sources the rules lean on:
//! - Pomodoro (Cirillo), 52/17 work pattern, 90-minute ultradian cycles (Kleitman, Lavie),
//!   Flowtime (break ≈ work / 5).
//! - Attention residue (Leroy 2009): switching costs focus, so switch only at a break and
//!   only after a full block.
//! - Flow (Csikszentmihalyi): protect a flow state, but cap continuous work.
//! - Post-lunch dip and chronotype peaks: deep work in the peak, quick wins in the trough.
//! - Tiny habits (Fogg) and the progress principle (Amabile): when energy is low, start
//!   with a short block on a quick win.
//! - Self-compassion (Neff; Breines & Chen 2012): after a setback, the tone never gets
//!   harsher, because self-criticism after failure lowers the motivation to improve.

use crate::types::Profile;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Rhythm {
    pub key: &'static str,
    pub label: &'static str,
    pub focus: f64,
    pub short_break: f64,
    pub long_break: f64,
    pub cycles_before_long: u32,
    /// Max consecutive focus blocks on one item before the coach proposes a switch.
    pub max_same: u32,
    pub note: &'static str,
}

pub const RHYTHMS: [Rhythm; 6] = [
    Rhythm {
        key: "pomodoro",
        label: "Pomodoro 25/5",
        focus: 25.0,
        short_break: 5.0,
        long_break: 15.0,
        cycles_before_long: 4,
        max_same: 2,
        note: "Klasik. Cocok untuk tugas yang mudah terdistraksi.",
    },
    Rhythm {
        key: "pemanasan",
        label: "Pemanasan 15/5",
        focus: 15.0,
        short_break: 5.0,
        long_break: 15.0,
        cycles_before_long: 4,
        max_same: 2,
        note: "Untuk hari berat: mulai kecil dulu, nanti naik.",
    },
    Rhythm {
        key: "deep50",
        label: "Fokus dalam 50/10",
        focus: 50.0,
        short_break: 10.0,
        long_break: 25.0,
        cycles_before_long: 3,
        max_same: 2,
        note: "Untuk kerja yang butuh pemanasan otak lama: menulis, coding, desain.",
    },
    Rhythm {
        key: "desktime",
        label: "52/17",
        focus: 52.0,
        short_break: 17.0,
        long_break: 17.0,
        cycles_before_long: 99,
        max_same: 1,
        note: "Jeda panjang tiap blok. Bagus untuk kerja campuran.",
    },
    Rhythm {
        key: "ultradian",
        label: "Siklus 90/20",
        focus: 90.0,
        short_break: 20.0,
        long_break: 30.0,
        cycles_before_long: 2,
        max_same: 1,
        note: "Ikuti ritme alami tubuh. Satu proyek besar per siklus.",
    },
    Rhythm {
        key: "flowtime",
        label: "Flowtime (bebas)",
        focus: 40.0,
        short_break: 8.0,
        long_break: 20.0,
        cycles_before_long: 3,
        max_same: 3,
        note: "Kerja sampai fokus turun; jeda = kerja ÷ 5.",
    },
];

pub fn rhythm(key: &str) -> &'static Rhythm {
    RHYTHMS.iter().find(|r| r.key == key).unwrap_or(&RHYTHMS[0])
}

/// Typical alertness by hour for a chronotype, 0..1.
pub fn circadian(hour: f64, chronotype: &str) -> f64 {
    let h = hour.rem_euclid(24.0);
    let pagi = match h {
        h if h < 6.0 => 0.25,
        h if h < 8.0 => 0.6,
        h if h < 12.0 => 0.9,
        h if h < 13.0 => 0.7,
        h if h < 15.0 => 0.45,
        h if h < 18.0 => 0.7,
        h if h < 21.0 => 0.55,
        _ => 0.35,
    };
    let malam = match h {
        h if h < 2.0 => 0.6,
        h if h < 9.0 => 0.3,
        h if h < 12.0 => 0.6,
        h if h < 13.0 => 0.55,
        h if h < 15.0 => 0.45,
        h if h < 18.0 => 0.65,
        h if h < 23.0 => 0.9,
        _ => 0.7,
    };
    match chronotype {
        "pagi" => pagi,
        "malam" => malam,
        _ => (pagi + malam) / 2.0,
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanItem {
    pub id: String,
    pub mu: f64,
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanRequest {
    /// Ranked best-first.
    pub ranking: Vec<PlanItem>,
    #[serde(default)]
    pub profile: Profile,
    #[serde(default)]
    pub rhythm: String,
    /// Local start time as fractional hour, e.g. 9.5 = 09:30.
    pub hour: f64,
    pub minutes_available: f64,
    #[serde(default = "three")]
    pub top_k: usize,
}

fn three() -> usize {
    3
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Block {
    pub kind: &'static str,
    pub item_id: Option<String>,
    pub start_min: f64,
    pub minutes: f64,
    pub suggestions: Vec<&'static str>,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Share {
    pub id: String,
    pub share: f64,
    pub minutes: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanResponse {
    pub rhythm: Rhythm,
    pub blocks: Vec<Block>,
    pub shares: Vec<Share>,
    pub notes: Vec<String>,
}

const SHORT_BREAKS: [&str; 6] = ["air", "mata", "regang", "napas", "postur", "jalan"];

fn is(tags: &[String], t: &str) -> bool {
    tags.iter().any(|x| x == t)
}

/// Time shares: softmax over priority with temperature 1, capped at 60% per item.
pub fn shares(items: &[PlanItem]) -> Vec<f64> {
    if items.is_empty() {
        return vec![];
    }
    let max = items.iter().map(|i| i.mu).fold(f64::MIN, f64::max);
    let mut w: Vec<f64> = items.iter().map(|i| (i.mu - max).exp()).collect();
    for _ in 0..5 {
        let s: f64 = w.iter().sum();
        w.iter_mut().for_each(|v| *v /= s);
        if items.len() == 1 || w.iter().all(|v| *v <= 0.6 + 1e-9) {
            break;
        }
        let excess: f64 = w.iter().map(|v| (v - 0.6).max(0.0)).sum();
        let free: f64 = w.iter().filter(|v| **v < 0.6).sum();
        w.iter_mut().for_each(|v| {
            if *v > 0.6 {
                *v = 0.6
            } else if free > 0.0 {
                *v += excess * *v / free
            }
        });
    }
    w
}

pub fn plan(req: &PlanRequest) -> PlanResponse {
    let mut notes = vec![];
    let k = req.top_k.clamp(1, req.ranking.len().max(1));
    let focus_set: Vec<PlanItem> = req.ranking.iter().take(k).cloned().collect();
    let share = shares(&focus_set);
    let start_energy =
        0.6 * circadian(req.hour, &req.profile.chronotype) + 0.4 * req.profile.energy;

    let mut key = if req.rhythm.is_empty() {
        "pomodoro"
    } else {
        req.rhythm.as_str()
    };
    if start_energy < 0.4 && key != "pemanasan" && key != "flowtime" {
        notes.push(format!(
            "Energimu sedang rendah. Blok pertama dibuat pendek (15 menit) dengan tugas ringan; ritme {} mulai sesudahnya.",
            rhythm(key).label
        ));
    }
    let r = rhythm(key);
    let mut blocks: Vec<Block> = vec![];
    let mut t = 0.0;
    let mut alloc = vec![0.0; focus_set.len()];
    let mut focus_done = 0.0;
    let mut cycles = 0u32;
    let mut last: Option<usize> = None;
    let mut same_run = 0u32;
    let mut breaks = 0usize;
    let total = req.minutes_available.max(0.0);

    while t + 10.0 <= total && !focus_set.is_empty() {
        let hour = req.hour + t / 60.0;
        if hour >= 23.0 {
            notes.push(
                "Rencana berhenti jam 23.00: tidur cukup lebih berharga dari satu blok lagi."
                    .into(),
            );
            break;
        }
        if focus_done >= 360.0 {
            notes.push("Lebih dari 6 jam fokus hari ini. Sisanya untuk istirahat.".into());
            break;
        }
        let energy = 0.6 * circadian(hour, &req.profile.chronotype) + 0.4 * req.profile.energy;
        let warmup = cycles == 0 && start_energy < 0.4 && key != "flowtime";
        let mut len = if warmup { 15.0 } else { r.focus };
        len = len.min(total - t);

        // Pick the item with the largest time deficit, adjusted for energy fit.
        let elapsed = focus_done + len;
        let mut best = 0;
        let mut best_score = f64::MIN;
        for (i, it) in focus_set.iter().enumerate() {
            let mut s = share[i] * elapsed - alloc[i];
            let heavy = is(&it.tags, "berat");
            let quick = is(&it.tags, "cepat");
            if warmup || energy < 0.5 {
                if quick {
                    s += 0.3 * len;
                }
                if heavy {
                    s -= 0.3 * len;
                }
            } else if energy >= 0.7 && heavy {
                s += 0.3 * len;
            }
            if last == Some(i) {
                let max_same = if heavy && energy >= 0.7 {
                    r.max_same + 1
                } else {
                    r.max_same
                };
                if same_run >= max_same && focus_set.len() > 1 {
                    s = f64::MIN / 2.0;
                } else {
                    s += 0.15 * len; // stickiness: switching has a cost (attention residue)
                }
            }
            if s > best_score {
                best_score = s;
                best = i;
            }
        }
        let item = &focus_set[best];
        let reason = if warmup {
            "Mulai kecil: blok pendek untuk membangun momentum.".to_string()
        } else if last == Some(best) {
            "Lanjut, karena pindah tugas memakan fokus.".to_string()
        } else if last.is_some() {
            "Ganti proyek: jatah waktu proyek sebelumnya sudah cukup untuk sekarang.".to_string()
        } else if energy >= 0.7 && is(&item.tags, "berat") {
            "Energi sedang tinggi: waktu yang tepat untuk tugas berat.".to_string()
        } else {
            "Prioritas tertinggi yang belum dapat jatah waktu.".to_string()
        };
        same_run = if last == Some(best) { same_run + 1 } else { 1 };
        last = Some(best);
        blocks.push(Block {
            kind: "focus",
            item_id: Some(item.id.clone()),
            start_min: t,
            minutes: len,
            suggestions: vec![],
            reason,
        });
        alloc[best] += len;
        focus_done += len;
        t += len;
        if !warmup {
            cycles += 1;
        } else {
            key = r.key;
        }
        if t + 5.0 > total {
            break;
        }

        // Break.
        let long = cycles > 0 && cycles.is_multiple_of(r.cycles_before_long);
        let mut b = if long { r.long_break } else { r.short_break };
        if r.key == "flowtime" {
            b = (len / 5.0).round().max(5.0);
        }
        let b = b.min(total - t);
        let mut sug: Vec<&'static str> = vec![];
        if long {
            sug.extend(["jalan", "air", "camilan", "tanpa_layar"]);
        } else {
            sug.push(SHORT_BREAKS[breaks % SHORT_BREAKS.len()]);
            if breaks % 2 == 1 && !sug.contains(&"air") {
                sug.push("air");
            }
        }
        if req.hour + (t + b) / 60.0 >= 21.5 {
            sug.push("redup");
        }
        blocks.push(Block {
            kind: if long { "long_break" } else { "break" },
            item_id: None,
            start_min: t,
            minutes: b,
            suggestions: sug,
            reason: if long {
                format!("Setelah {} blok fokus, otak butuh jeda panjang.", cycles)
            } else {
                "Jeda pendek menjaga fokus blok berikutnya.".into()
            },
        });
        breaks += 1;
        t += b;
    }

    let shares_out = focus_set
        .iter()
        .zip(&share)
        .zip(&alloc)
        .map(|((it, s), m)| Share {
            id: it.id.clone(),
            share: *s,
            minutes: *m,
        })
        .collect();
    PlanResponse {
        rhythm: r.clone(),
        blocks,
        shares: shares_out,
        notes,
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BreakRequest {
    #[serde(default)]
    pub rhythm: String,
    pub item_id: String,
    /// Consecutive focus blocks just finished on this item.
    pub cycles_on_item: u32,
    pub cycles_today: u32,
    pub minutes_today: f64,
    pub hour: f64,
    /// How the user feels now: "flow" | "ok" | "jenuh" | "capek".
    pub state: String,
    #[serde(default)]
    pub water_glasses: u32,
    /// Ranked candidates (best first), including the current item.
    pub candidates: Vec<PlanItem>,
    #[serde(default)]
    pub profile: Profile,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BreakResponse {
    /// "lanjut" | "ganti" | "istirahat_panjang" | "selesai"
    pub action: &'static str,
    pub next_item: Option<String>,
    pub break_minutes: f64,
    pub next_focus_minutes: f64,
    pub suggestions: Vec<&'static str>,
    pub reason: String,
}

/// Glasses of water expected by this hour for ~8 glasses spread over 07:00–21:00.
pub fn expected_water(hour: f64) -> u32 {
    (((hour - 7.0) / 14.0 * 8.0).floor()).clamp(0.0, 8.0) as u32
}

pub fn on_break(req: &BreakRequest) -> BreakResponse {
    let r = rhythm(if req.rhythm.is_empty() {
        "pomodoro"
    } else {
        &req.rhythm
    });
    let cur = req.candidates.iter().find(|c| c.id == req.item_id);
    let heavy = cur.is_some_and(|c| is(&c.tags, "berat"));
    let mut sug: Vec<&'static str> = vec![];
    let thirsty = req.water_glasses < expected_water(req.hour);
    if thirsty {
        sug.push("air");
    }
    let rotate = SHORT_BREAKS[req.cycles_today as usize % SHORT_BREAKS.len()];
    if !sug.contains(&rotate) {
        sug.push(rotate);
    }

    let stop = |reason: &str| BreakResponse {
        action: "selesai",
        next_item: None,
        break_minutes: 0.0,
        next_focus_minutes: 0.0,
        suggestions: vec!["air", "tanpa_layar", "redup"],
        reason: reason.into(),
    };
    if req.hour >= 23.0 {
        return stop("Sudah larut. Berhenti sekarang supaya besok tetap tajam.");
    }
    if req.minutes_today >= 360.0 {
        return stop("Sudah lebih dari 6 jam fokus. Lebih banyak lagi justru menurunkan kualitas.");
    }
    if req.state == "capek" && req.minutes_today >= 240.0 {
        return stop("Capek setelah 4 jam lebih fokus adalah sinyal untuk selesai, bukan dipaksa.");
    }

    // Pick a different item, preferring a different kind of work (heavy ↔ light).
    let other = || -> Option<&PlanItem> {
        let mut others: Vec<&PlanItem> = req
            .candidates
            .iter()
            .filter(|c| c.id != req.item_id)
            .collect();
        others.sort_by(|a, b| {
            let fa = (is(&a.tags, "berat") != heavy) as i32;
            let fb = (is(&b.tags, "berat") != heavy) as i32;
            fb.cmp(&fa).then(b.mu.total_cmp(&a.mu))
        });
        others.first().copied()
    };

    let long_due = req.cycles_today > 0 && req.cycles_today.is_multiple_of(r.cycles_before_long);
    let mut brk = if long_due || req.state == "capek" {
        r.long_break
    } else {
        r.short_break
    };
    if long_due || req.state == "capek" {
        sug = vec!["jalan", "air", "camilan", "tanpa_layar"];
    }
    let mut focus = r.focus;
    if req.state == "capek" {
        focus = focus.min(15.0); // come back small
    }

    let (action, next, reason) = match req.state.as_str() {
        "flow" if req.cycles_on_item <= r.max_same => (
            "lanjut",
            Some(req.item_id.clone()),
            "Kamu sedang mengalir. Jeda singkat lalu lanjut tugas yang sama.".to_string(),
        ),
        "flow" => match other() {
            Some(o) => (
                "ganti",
                Some(o.id.clone()),
                format!(
                    "Sudah {} blok berturut-turut. Ganti proyek supaya yang lain juga maju; catat langkah berikutnya dulu agar mudah kembali.",
                    req.cycles_on_item
                ),
            ),
            None => (
                "lanjut",
                Some(req.item_id.clone()),
                "Hanya satu proyek fokus; lanjut setelah jeda.".to_string(),
            ),
        },
        "jenuh" => match other() {
            Some(o) => (
                "ganti",
                Some(o.id.clone()),
                "Jenuh adalah tanda ganti jenis kerja, bukan tanda gagal.".to_string(),
            ),
            None => {
                brk = r.long_break;
                (
                    "istirahat_panjang",
                    Some(req.item_id.clone()),
                    "Ambil jeda lebih panjang, lalu kembali dengan blok pendek.".to_string(),
                )
            }
        },
        "capek" => (
            "istirahat_panjang",
            Some(req.item_id.clone()),
            "Tubuh minta jeda. Istirahat panjang, lalu mulai lagi dengan 15 menit.".to_string(),
        ),
        _ if req.cycles_on_item >= r.max_same => match other() {
            Some(o) => (
                "ganti",
                Some(o.id.clone()),
                "Jatah blok untuk tugas ini sudah cukup. Saatnya proyek berikutnya.".to_string(),
            ),
            None => (
                "lanjut",
                Some(req.item_id.clone()),
                "Lanjut setelah jeda.".to_string(),
            ),
        },
        _ => (
            "lanjut",
            Some(req.item_id.clone()),
            "Ritme bagus. Jeda singkat lalu lanjut.".to_string(),
        ),
    };
    let action = if long_due && action == "lanjut" {
        "istirahat_panjang"
    } else {
        action
    };
    if r.key == "flowtime" {
        brk = (r.focus / 5.0).round().max(5.0);
    }
    if req.hour + brk / 60.0 >= 21.5 && !sug.contains(&"redup") {
        sug.push("redup");
    }
    BreakResponse {
        action,
        next_item: next,
        break_minutes: brk,
        next_focus_minutes: focus,
        suggestions: sug,
        reason,
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToneRequest {
    #[serde(default)]
    pub profile: Profile,
    /// "mulai" | "jeda" | "lanjut" | "gagal" | "selesai"
    #[serde(default)]
    pub context: String,
    /// Focus blocks skipped or abandoned recently.
    #[serde(default)]
    pub skipped: u32,
    #[serde(default)]
    pub completed: u32,
    /// Items deferred during ranking (a mild avoidance signal).
    #[serde(default)]
    pub deferrals: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToneResponse {
    /// "lembut" | "seimbang" | "tegas"
    pub tone: &'static str,
    pub score: f64,
    pub reason: String,
}

pub fn tone(req: &ToneRequest) -> ToneResponse {
    let p = &req.profile;
    let total = (req.skipped + req.completed) as f64;
    let failure = if total > 0.0 {
        req.skipped as f64 / total
    } else {
        0.0
    };
    let avoidance = ((req.deferrals as f64) / 4.0).min(1.0);
    let mut s = 0.15 + 0.45 * p.challenge + 0.25 * p.energy + 0.2 * avoidance - 0.35 * failure;
    if req.context == "gagal" {
        // Self-compassion after setbacks; stronger for people who are hard on themselves.
        s -= 0.15 + 0.2 * p.self_critic;
    }
    let s = s.clamp(0.0, 1.0);
    let (tone, reason) = if p.energy < 0.3 || req.context == "gagal" && s < 0.55 {
        (
            "lembut",
            "Energi rendah atau baru saja tersandung: dorongan lembut lebih membantu daripada tekanan.",
        )
    } else if s > 0.55 {
        (
            "tegas",
            "Kamu minta ditantang dan energimu cukup: dorongan tegas.",
        )
    } else if s < 0.35 {
        (
            "lembut",
            "Profilmu lebih terbantu dengan pengingat yang hangat.",
        )
    } else {
        ("seimbang", "Campuran hangat dan tegas.")
    };
    ToneResponse {
        tone,
        score: s,
        reason: reason.into(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn it(id: &str, mu: f64, tags: &[&str]) -> PlanItem {
        PlanItem {
            id: id.into(),
            mu,
            tags: tags.iter().map(|s| s.to_string()).collect(),
        }
    }

    #[test]
    fn shares_are_capped_and_sum_to_one() {
        let s = shares(&[it("a", 5.0, &[]), it("b", 0.0, &[]), it("c", -1.0, &[])]);
        assert!((s.iter().sum::<f64>() - 1.0).abs() < 1e-9);
        assert!(s[0] <= 0.6 + 1e-9);
    }

    #[test]
    fn plan_alternates_focus_and_breaks_and_switches() {
        let req = PlanRequest {
            ranking: vec![
                it("a", 1.0, &["berat"]),
                it("b", 0.5, &["cepat"]),
                it("c", 0.0, &[]),
            ],
            profile: Profile {
                chronotype: "pagi".into(),
                energy: 0.8,
                ..Default::default()
            },
            rhythm: "pomodoro".into(),
            hour: 9.0,
            minutes_available: 240.0,
            top_k: 3,
        };
        let p = plan(&req);
        assert_eq!(p.blocks[0].kind, "focus");
        assert_eq!(p.blocks[1].kind, "break");
        let focus: Vec<&str> = p
            .blocks
            .iter()
            .filter(|b| b.kind == "focus")
            .map(|b| b.item_id.as_deref().unwrap())
            .collect();
        // Never more than max_same+1 identical focus blocks in a row.
        let mut run = 1;
        for w in focus.windows(2) {
            run = if w[0] == w[1] { run + 1 } else { 1 };
            assert!(run <= 3);
        }
        assert!(focus.contains(&"b") && focus.contains(&"c"));
        assert!(p.blocks.iter().any(|b| b.kind == "long_break"));
    }

    #[test]
    fn low_energy_starts_small_with_a_quick_win() {
        let req = PlanRequest {
            ranking: vec![it("deep", 2.0, &["berat"]), it("quick", 1.0, &["cepat"])],
            profile: Profile {
                chronotype: "pagi".into(),
                energy: 0.0,
                ..Default::default()
            },
            rhythm: "deep50".into(),
            hour: 14.0,
            minutes_available: 120.0,
            top_k: 2,
        };
        let p = plan(&req);
        assert_eq!(p.blocks[0].minutes, 15.0);
        assert_eq!(p.blocks[0].item_id.as_deref(), Some("quick"));
    }

    #[test]
    fn break_rules() {
        let base = BreakRequest {
            rhythm: "pomodoro".into(),
            item_id: "a".into(),
            cycles_on_item: 1,
            cycles_today: 1,
            minutes_today: 25.0,
            hour: 10.0,
            state: "flow".into(),
            water_glasses: 0,
            candidates: vec![it("a", 1.0, &["berat"]), it("b", 0.5, &["cepat"])],
            profile: Profile::default(),
        };
        let r = on_break(&base);
        assert_eq!(r.action, "lanjut");
        assert_eq!(r.suggestions[0], "air");
        let jenuh = on_break(&BreakRequest {
            state: "jenuh".into(),
            ..base.clone()
        });
        assert_eq!(jenuh.action, "ganti");
        assert_eq!(jenuh.next_item.as_deref(), Some("b"));
        let late = on_break(&BreakRequest {
            hour: 23.2,
            ..base.clone()
        });
        assert_eq!(late.action, "selesai");
        let long = on_break(&BreakRequest {
            cycles_today: 4,
            state: "ok".into(),
            ..base
        });
        assert_eq!(long.action, "istirahat_panjang");
    }

    #[test]
    fn tone_softens_after_failure() {
        let p = Profile {
            challenge: 1.0,
            energy: 0.9,
            self_critic: 1.0,
            ..Default::default()
        };
        let start = tone(&ToneRequest {
            profile: p.clone(),
            context: "mulai".into(),
            skipped: 0,
            completed: 3,
            deferrals: 0,
        });
        let fail = tone(&ToneRequest {
            profile: p,
            context: "gagal".into(),
            skipped: 2,
            completed: 1,
            deferrals: 0,
        });
        assert_eq!(start.tone, "tegas");
        assert_ne!(fail.tone, "tegas");
    }
}
