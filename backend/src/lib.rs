pub mod config;
pub mod modules;
pub mod shared;

use std::sync::Arc;

use axum::{
    http::{HeaderValue, Method},
    Router,
};
use tower_http::{
    cors::{AllowOrigin, CorsLayer},
    trace::TraceLayer,
};

use crate::modules::scheduling::{
    api as scheduling_api, repo::SchedulingRepository, service::SchedulingService,
};

pub fn build_app<R>(
    scheduling_service: Arc<SchedulingService<R>>,
    cors_allow_origins: Vec<HeaderValue>,
) -> Router
where
    R: SchedulingRepository + Send + Sync + 'static,
{
    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(cors_allow_origins))
        .allow_methods([Method::GET, Method::OPTIONS]);

    Router::new()
        .merge(scheduling_api::router(scheduling_service))
        .layer(TraceLayer::new_for_http())
        .layer(cors)
}
