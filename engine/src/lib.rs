//! Pilih Prioritas decision engine.
//!
//! One JSON-in/JSON-out entry point (`call`) is shared by the browser (WASM) and the
//! optional Axum API, so both always run the same math.

pub mod linalg;
pub mod merge;
pub mod planner;
pub mod rank;
pub mod rng;
pub mod types;

use serde_json::{Value, json};

/// Dispatch `{ "op": "...", ...args }` and return a JSON string.
/// Ops: `analyze`, `plan`, `break`, `tone`, `merge`, `rhythms`, `version`.
pub fn call(input: &str) -> String {
    let out = (|| -> Result<Value, String> {
        let v: Value = serde_json::from_str(input).map_err(|e| format!("invalid JSON: {e}"))?;
        let op = v
            .get("op")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let parse = |what: &str| format!("invalid {what} request");
        Ok(match op.as_str() {
            "analyze" => {
                let req: types::RankRequest =
                    serde_json::from_value(v).map_err(|e| format!("{}: {e}", parse("analyze")))?;
                if req.items.len() > 60 {
                    return Err("maximum 60 items".into());
                }
                if req.decisions.len() > 2000 {
                    return Err("maximum 2000 decisions".into());
                }
                serde_json::to_value(rank::analyze(&req)).unwrap()
            }
            "plan" => {
                let req: planner::PlanRequest =
                    serde_json::from_value(v).map_err(|e| format!("{}: {e}", parse("plan")))?;
                if !(0.0..=24.0 * 60.0).contains(&req.minutes_available) {
                    return Err("minutesAvailable out of range".into());
                }
                serde_json::to_value(planner::plan(&req)).unwrap()
            }
            "break" => {
                let req: planner::BreakRequest =
                    serde_json::from_value(v).map_err(|e| format!("{}: {e}", parse("break")))?;
                serde_json::to_value(planner::on_break(&req)).unwrap()
            }
            "tone" => {
                let req: planner::ToneRequest =
                    serde_json::from_value(v).map_err(|e| format!("{}: {e}", parse("tone")))?;
                serde_json::to_value(planner::tone(&req)).unwrap()
            }
            "merge" => {
                let req: merge::MergeRequest =
                    serde_json::from_value(v).map_err(|e| format!("{}: {e}", parse("merge")))?;
                serde_json::to_value(merge::merge(&req)).unwrap()
            }
            "rhythms" => json!(planner::RHYTHMS),
            "version" => json!({ "engine": env!("CARGO_PKG_VERSION") }),
            other => return Err(format!("unknown op: {other}")),
        })
    })();
    match out {
        Ok(v) => json!({ "ok": true, "data": v }).to_string(),
        Err(e) => json!({ "ok": false, "error": e }).to_string(),
    }
}

/// WASM ABI: the host writes UTF-8 JSON into memory from `pp_alloc`, calls `pp_call`,
/// reads the result pointer/length, then frees both buffers with `pp_free`.
#[cfg(target_arch = "wasm32")]
mod wasm {
    use std::alloc::{Layout, alloc, dealloc};

    static mut OUT_LEN: usize = 0;

    #[unsafe(no_mangle)]
    pub extern "C" fn pp_alloc(len: usize) -> *mut u8 {
        unsafe { alloc(Layout::from_size_align(len.max(1), 1).unwrap()) }
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn pp_free(ptr: *mut u8, len: usize) {
        unsafe { dealloc(ptr, Layout::from_size_align(len.max(1), 1).unwrap()) }
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn pp_call(ptr: *const u8, len: usize) -> *mut u8 {
        let input = unsafe { std::slice::from_raw_parts(ptr, len) };
        let out = super::call(std::str::from_utf8(input).unwrap_or("")).into_bytes();
        let n = out.len();
        let dst = pp_alloc(n);
        unsafe {
            std::ptr::copy_nonoverlapping(out.as_ptr(), dst, n);
            OUT_LEN = n;
        }
        dst
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn pp_out_len() -> usize {
        unsafe { OUT_LEN }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn dispatches_and_reports_errors() {
        assert!(super::call(r#"{"op":"version"}"#).contains("\"ok\":true"));
        assert!(super::call(r#"{"op":"nope"}"#).contains("unknown op"));
        assert!(super::call("not json").contains("invalid JSON"));
        let r = super::call(r#"{"op":"analyze","items":[{"id":"a"},{"id":"b"}]}"#);
        assert!(r.contains("\"kind\":\"duel\""), "{r}");
    }
}
