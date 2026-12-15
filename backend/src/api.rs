use axum::{
    Json, Router,
    extract::DefaultBodyLimit,
    http::StatusCode,
    routing::{get, post},
};
use serde::Serialize;

pub fn router() -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/v1/engine", post(engine))
        .layer(DefaultBodyLimit::max(256 * 1024))
}

#[derive(Serialize)]
struct Health {
    ok: bool,
    stack: &'static str,
    version: &'static str,
}

/// Stateless access to the same engine the browser runs as WASM, for agents and scripts.
/// Body: `{ "op": "analyze" | "plan" | "break" | "tone" | "merge" | "rhythms", ... }`.
async fn engine(body: String) -> (StatusCode, [(&'static str, &'static str); 1], String) {
    let out = pp_engine::call(&body);
    let ok = out.starts_with("{\"data\"") || out.contains("\"ok\":true");
    let status = if ok {
        StatusCode::OK
    } else {
        StatusCode::BAD_REQUEST
    };
    (status, [("content-type", "application/json")], out)
}

async fn health() -> Json<Health> {
    Json(Health {
        ok: true,
        stack: "Rust + Axum",
        version: env!("CARGO_PKG_VERSION"),
    })
}

#[cfg(test)]
mod tests {
    use axum::{
        body::{Body, to_bytes},
        http::{Request, StatusCode},
    };
    use serde_json::{Value, json};
    use tower::ServiceExt;

    #[tokio::test]
    async fn returns_only_build_metadata() {
        let response = super::router()
            .oneshot(Request::get("/health").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        let body = to_bytes(response.into_body(), 1024).await.unwrap();
        let body: Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(
            body,
            json!({"ok": true, "stack": "Rust + Axum", "version": env!("CARGO_PKG_VERSION")})
        );
    }

    #[tokio::test]
    async fn engine_ranks_and_rejects_bad_input() {
        let ok = super::router()
            .oneshot(
                Request::post("/v1/engine")
                    .body(Body::from(
                        r#"{"op":"analyze","items":[{"id":"a"},{"id":"b"}]}"#,
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(ok.status(), StatusCode::OK);
        let body: Value =
            serde_json::from_slice(&to_bytes(ok.into_body(), 65536).await.unwrap()).unwrap();
        assert_eq!(body["data"]["next"]["kind"], "duel");
        let bad = super::router()
            .oneshot(Request::post("/v1/engine").body(Body::from("{}")).unwrap())
            .await
            .unwrap();
        assert_eq!(bad.status(), StatusCode::BAD_REQUEST);
    }
}
