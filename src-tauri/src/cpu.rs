use std::sync::{Mutex, PoisonError};

use sysinfo::{CpuRefreshKind, RefreshKind, System};

/// Measures the CPU load of the whole machine (macOS, Windows and Linux).
pub struct CpuMonitor {
    /// `None` where the system cannot be queried.
    system: Option<Mutex<System>>,
}

impl CpuMonitor {
    pub fn new() -> Self {
        let system = System::new_with_specifics(cpu_refresh_kind()).ok().map(|mut system| {
            // The first measurement has nothing to compare with; take it now so that the first call of `load` is valid.
            system.refresh_cpu_usage();
            Mutex::new(system)
        });
        Self { system }
    }

    /// Average load of all cores since the previous call (or since `new`) as a fraction: 0.0 is idle, 1.0 is
    /// every core busy. Calls closer together than `sysinfo::MINIMUM_CPU_UPDATE_INTERVAL` repeat the last value.
    pub fn load(&self) -> f32 {
        let Some(system) = &self.system else {
            return 0.0;
        };
        let mut system = system.lock().unwrap_or_else(PoisonError::into_inner);
        system.refresh_cpu_usage();
        (system.global_cpu_usage() / 100.0).clamp(0.0, 1.0)
    }
}

fn cpu_refresh_kind() -> RefreshKind {
    RefreshKind::nothing().with_cpu(CpuRefreshKind::nothing().with_usage())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::thread::sleep;

    #[test]
    fn load_is_a_fraction() {
        let monitor = CpuMonitor::new();
        sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL);
        let load = monitor.load();
        assert!((0.0..=1.0).contains(&load), "load was {load}");
    }
}
