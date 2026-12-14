use sqlx::postgres::PgPoolOptions;

use sinapsa_backend::config::AppConfig;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let config = AppConfig::from_env()?;

    let pool = PgPoolOptions::new()
        .max_connections(5)
        .connect(&config.database_url)
        .await?;

    sqlx::migrate!("./migrations").run(&pool).await?;
    sqlx::raw_sql(include_str!("../../seeds/demo_seed.sql"))
        .execute(&pool)
        .await?;

    println!(
        "Seed demo aplicado correctamente para el centro '{}' (hoy en America/Guatemala y fecha de ejemplo 2026-12-21).",
        config.demo_tenant_slug
    );
    Ok(())
}
