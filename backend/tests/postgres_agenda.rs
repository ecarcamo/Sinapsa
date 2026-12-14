use std::sync::Arc;

use axum::{
    body::Body,
    http::{Method, Request, StatusCode},
};
use chrono::{Duration, Utc};
use http_body_util::BodyExt;
use serde_json::Value;
use sqlx::postgres::PgPoolOptions;
use tower::ServiceExt;

use sinapsa_backend::{
    build_app,
    modules::scheduling::{
        domain::guatemala_today, repo::PgSchedulingRepo, service::SchedulingService,
    },
};

async fn send_get(app: axum::Router, uri: &str) -> (StatusCode, Value) {
    let response = app
        .oneshot(
            Request::builder()
                .method(Method::GET)
                .uri(uri)
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    let status = response.status();
    let body = response.into_body().collect().await.unwrap().to_bytes();
    let json: Value = serde_json::from_slice(&body).unwrap();
    (status, json)
}

#[tokio::test]
#[ignore = "requires DATABASE_URL pointing to a running local PostgreSQL instance"]
async fn db_to_axum_agenda_circuit_and_guatemala_boundaries() {
    let _ = dotenvy::dotenv();
    let database_url =
        std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run DB integration test");

    let pool = PgPoolOptions::new()
        .max_connections(5)
        .connect(&database_url)
        .await
        .expect("connect to PostgreSQL");

    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .expect("run migrations");

    sqlx::raw_sql(include_str!("../seeds/demo_seed.sql"))
        .execute(&pool)
        .await
        .expect("run demo seed");

    let repo = PgSchedulingRepo::new(pool);
    let service = Arc::new(SchedulingService::new(repo, "clinica-la-reforma"));
    let app = build_app(service, vec![]);

    let (health_status, health_json) = send_get(app.clone(), "/api/health").await;
    assert_eq!(health_status, StatusCode::OK);
    assert_eq!(health_json["status"], "ok");

    let today_gt = guatemala_today(Utc::now());
    let yesterday_gt = today_gt - Duration::days(1);
    let tomorrow_gt = today_gt + Duration::days(1);

    // 1. Default today view: 6 appointments in chronological order, 2 doctors listed
    let (status, today_json) = send_get(app.clone(), "/api/appointments").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(today_json["date"], today_gt.format("%Y-%m-%d").to_string());
    assert_eq!(today_json["timezone"], "America/Guatemala");
    assert_eq!(today_json["doctors"].as_array().unwrap().len(), 2);

    let today_appts = today_json["appointments"].as_array().unwrap();
    assert_eq!(today_appts.len(), 6);
    for pair in today_appts.windows(2) {
        assert!(pair[0]["starts_at"].as_str().unwrap() <= pair[1]["starts_at"].as_str().unwrap());
    }

    // 2. Yesterday 23:30-06:00 boundary appointment belongs to yesterday_gt, not today_gt
    let (status, yest_json) = send_get(
        app.clone(),
        &format!("/api/appointments?date={}", yesterday_gt.format("%Y-%m-%d")),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let yest_appts = yest_json["appointments"].as_array().unwrap();
    assert_eq!(yest_appts.len(), 1);
    assert!(yest_appts[0]["starts_at"]
        .as_str()
        .unwrap()
        .contains("23:30:00-06:00"));

    // 3. Tomorrow filtered by Dra. Montes (who has 0 tomorrow) still lists both doctors
    let (status, empty_doc_json) = send_get(
        app.clone(),
        &format!(
            "/api/appointments?date={}&doctor_id=33333333-3333-4333-8333-333333333301",
            tomorrow_gt.format("%Y-%m-%d")
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(empty_doc_json["doctors"].as_array().unwrap().len(), 2);
    assert_eq!(empty_doc_json["appointments"].as_array().unwrap().len(), 0);

    // 4. Documented fixed example date 2026-12-21
    let (status, example_json) = send_get(app, "/api/appointments?date=2026-12-21").await;
    assert_eq!(status, StatusCode::OK);
    assert!(example_json["appointments"].as_array().unwrap().len() >= 3);
}
