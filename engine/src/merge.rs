//! Combine several people's rankings: Borda count plus Kendall's W (agreement).

use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MergeRequest {
    /// One ordered list of item ids per person, best first.
    pub rankings: Vec<Vec<String>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MergedItem {
    pub id: String,
    /// Mean normalized Borda score, 0–100.
    pub score: f64,
    pub mean_rank: f64,
    /// How many people ranked this item.
    pub voters: usize,
    /// Spread of normalized positions (0 = everyone agrees).
    pub spread: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MergeResponse {
    pub items: Vec<MergedItem>,
    /// Kendall's coefficient of concordance on the items everyone ranked (0..1).
    pub kendall_w: Option<f64>,
    pub common_items: usize,
}

pub fn merge(req: &MergeRequest) -> MergeResponse {
    let mut pos: BTreeMap<String, Vec<(f64, f64)>> = BTreeMap::new();
    for list in &req.rankings {
        let m = list.len();
        for (p, id) in list.iter().enumerate() {
            let norm = if m > 1 {
                (m - 1 - p) as f64 / (m - 1) as f64
            } else {
                1.0
            };
            pos.entry(id.clone())
                .or_default()
                .push((norm, (p + 1) as f64));
        }
    }
    let mut items: Vec<MergedItem> = pos
        .into_iter()
        .map(|(id, v)| {
            let n = v.len() as f64;
            let mean = v.iter().map(|x| x.0).sum::<f64>() / n;
            let var = v.iter().map(|x| (x.0 - mean).powi(2)).sum::<f64>() / n;
            MergedItem {
                id,
                score: 100.0 * mean,
                mean_rank: v.iter().map(|x| x.1).sum::<f64>() / n,
                voters: v.len(),
                spread: var.sqrt(),
            }
        })
        .collect();
    items.sort_by(|a, b| {
        b.score
            .total_cmp(&a.score)
            .then(a.mean_rank.total_cmp(&b.mean_rank))
    });

    // Kendall's W over the common items, re-ranked within each list.
    let common: BTreeSet<String> = req
        .rankings
        .iter()
        .map(|l| l.iter().cloned().collect::<BTreeSet<_>>())
        .reduce(|a, b| a.intersection(&b).cloned().collect())
        .unwrap_or_default();
    let n = common.len();
    let m = req.rankings.len();
    let kendall_w = if m >= 2 && n >= 2 {
        let mut sums: BTreeMap<&String, f64> = common.iter().map(|c| (c, 0.0)).collect();
        for list in &req.rankings {
            let mut r = 0.0;
            for id in list {
                if let Some(s) = sums.get_mut(id) {
                    r += 1.0;
                    *s += r;
                }
            }
        }
        let mean = m as f64 * (n as f64 + 1.0) / 2.0;
        let s: f64 = sums.values().map(|v| (v - mean).powi(2)).sum();
        Some(12.0 * s / ((m * m) as f64 * ((n * n * n) as f64 - n as f64)))
    } else {
        None
    };
    MergeResponse {
        items,
        kendall_w,
        common_items: n,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn v(x: &[&str]) -> Vec<String> {
        x.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn identical_rankings_have_full_agreement() {
        let r = merge(&MergeRequest {
            rankings: vec![v(&["a", "b", "c"]), v(&["a", "b", "c"])],
        });
        assert_eq!(r.items[0].id, "a");
        assert!((r.kendall_w.unwrap() - 1.0).abs() < 1e-12);
    }

    #[test]
    fn reversed_rankings_have_no_agreement() {
        let r = merge(&MergeRequest {
            rankings: vec![v(&["a", "b", "c"]), v(&["c", "b", "a"])],
        });
        assert!(r.kendall_w.unwrap().abs() < 1e-12);
    }
}
