use std::net::{IpAddr, Ipv4Addr, SocketAddr};

use axum::http::HeaderValue;
use thiserror::Error;

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub database_url: String,
    pub server_addr: SocketAddr,
    pub demo_tenant_slug: String,
    pub cors_allow_origins: Vec<HeaderValue>,
    pub auto_migrate: bool,
}

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("DATABASE_URL environment variable is required")]
    MissingDatabaseUrl,
    #[error("invalid SERVER_ADDR '{0}': {1}")]
    InvalidServerAddr(String, String),
    #[error("SERVER_ADDR must be a loopback address for this local demo (got '{0}')")]
    NonLoopbackAddr(SocketAddr),
    #[error("invalid CORS origin '{0}'")]
    InvalidCorsOrigin(String),
}

impl AppConfig {
    pub fn from_env() -> Result<Self, ConfigError> {
        let _ = dotenvy::dotenv();

        let database_url = std::env::var("DATABASE_URL")
            .ok()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
            .ok_or(ConfigError::MissingDatabaseUrl)?;

        let server_addr_raw = std::env::var("SERVER_ADDR")
            .unwrap_or_else(|_| SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST), 8080).to_string());
        let server_addr: SocketAddr = server_addr_raw
            .trim()
            .parse()
            .map_err(|e: std::net::AddrParseError| {
                ConfigError::InvalidServerAddr(server_addr_raw.clone(), e.to_string())
            })?;

        if !server_addr.ip().is_loopback() {
            return Err(ConfigError::NonLoopbackAddr(server_addr));
        }

        let demo_tenant_slug = std::env::var("DEMO_TENANT_SLUG")
            .ok()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
            .unwrap_or_else(|| "clinica-la-reforma".to_string());

        let cors_raw = std::env::var("CORS_ALLOW_ORIGINS")
            .unwrap_or_else(|_| "http://127.0.0.1:5173,http://localhost:5173".to_string());
        let mut cors_allow_origins = Vec::new();
        for item in cors_raw.split(',').map(str::trim).filter(|s| !s.is_empty()) {
            let value = HeaderValue::from_str(item)
                .map_err(|_| ConfigError::InvalidCorsOrigin(item.to_string()))?;
            cors_allow_origins.push(value);
        }

        let auto_migrate = std::env::var("AUTO_MIGRATE")
            .map(|v| !matches!(v.trim().to_ascii_lowercase().as_str(), "0" | "false" | "no"))
            .unwrap_or(true);

        Ok(Self {
            database_url,
            server_addr,
            demo_tenant_slug,
            cors_allow_origins,
            auto_migrate,
        })
    }
}
