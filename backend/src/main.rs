use std::sync::Arc;

use sqlx::postgres::PgPoolOptions;
use tokio::net::TcpListener;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt, EnvFilter};

use sinapsa_backend::{
    build_app,
    config::AppConfig,
    modules::scheduling::{repo::PgSchedulingRepo, service::SchedulingService},
};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::registry()
        .with(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "sinapsa_backend=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    let config = AppConfig::from_env()?;

    let pool = PgPoolOptions::new()
        .max_connections(10)
        .connect(&config.database_url)
        .await?;

    if config.auto_migrate {
        sqlx::migrate!("./migrations").run(&pool).await?;
    }

    let repo = PgSchedulingRepo::new(pool);
    let scheduling_service = Arc::new(SchedulingService::new(repo, &config.demo_tenant_slug));
    let app = build_app(scheduling_service, config.cors_allow_origins);

    let listener = TcpListener::bind(config.server_addr).await?;
    tracing::info!(
        addr = %config.server_addr,
        center = %config.demo_tenant_slug,
        "Sinapsa backend escuchando en loopback"
    );

    axum::serve(listener, app).await?;
    Ok(())
}
