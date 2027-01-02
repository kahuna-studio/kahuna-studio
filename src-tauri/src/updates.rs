//! Updating the installed Studio, and with it the compiler it brings along, to the latest release.

use crate::live::LiveRuns;
use tauri::{AppHandle, Manager, command};
use tauri_plugin_updater::{Update, UpdaterExt};

/// Whether a newer release than the running one exists.
#[command]
pub async fn update_available(app: AppHandle) -> Result<bool, String> {
    Ok(latest_update(&app).await?.is_some())
}

/// Downloads and installs the latest release, and restarts the Studio.
#[command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let Some(update) = latest_update(&app).await? else {
        return Ok(());
    };
    let package = update.download(|_, _| {}, || {}).await.map_err(|error| error.to_string())?;
    // On Windows the installer ends this process right away, and it cannot replace a running compiler.
    app.state::<LiveRuns>().stop_all();
    update.install(package).map_err(|error| error.to_string())?;
    app.restart()
}

async fn latest_update(app: &AppHandle) -> Result<Option<Update>, String> {
    app.updater().map_err(|error| error.to_string())?.check().await.map_err(|error| error.to_string())
}
