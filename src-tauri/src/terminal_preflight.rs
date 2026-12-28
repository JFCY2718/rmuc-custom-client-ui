//! Local UDP bind checks only. No packets, connects, DNS, or interface scanning.
use serde::Serialize;
use std::io;
use std::net::UdpSocket;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum BindAvailability {
    Available,
    AddressUnavailable,
    InUse,
    Denied,
    Unknown,
}

#[derive(Debug, Serialize)]
pub struct BindCheck {
    address: &'static str,
    status: BindAvailability,
    os_error: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct BindChecks {
    loopback_video: BindCheck,
    referee_interface: BindCheck,
    referee_video: BindCheck,
}

#[derive(Debug, Serialize)]
pub struct TerminalPreflight {
    platform: &'static str,
    arch: &'static str,
    checks: BindChecks,
}

fn classify(error: &io::Error) -> BindAvailability {
    match error.kind() {
        io::ErrorKind::AddrNotAvailable => BindAvailability::AddressUnavailable,
        io::ErrorKind::AddrInUse => BindAvailability::InUse,
        io::ErrorKind::PermissionDenied => BindAvailability::Denied,
        _ => BindAvailability::Unknown,
    }
}

fn inspect_with(mut bind: impl FnMut(&str) -> io::Result<()>) -> TerminalPreflight {
    let mut check = |address| match bind(address) {
        Ok(()) => BindCheck {
            address,
            status: BindAvailability::Available,
            os_error: None,
        },
        Err(error) => BindCheck {
            address,
            status: classify(&error),
            os_error: error.raw_os_error(),
        },
    };
    TerminalPreflight {
        platform: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        checks: BindChecks {
            loopback_video: check("127.0.0.1:3334"),
            referee_interface: check("192.168.12.2:0"),
            referee_video: check("192.168.12.2:3334"),
        },
    }
}

/// UI must skip this check while it owns a running video socket. A successful
/// bind proves local availability only; it does not prove referee reachability.
#[tauri::command]
pub fn terminal_preflight() -> TerminalPreflight {
    inspect_with(|address| UdpSocket::bind(address).map(drop))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checks_exactly_three_local_bind_targets_using_injected_results_only() {
        let mut addresses = Vec::new();
        let report = inspect_with(|address| {
            addresses.push(address.to_string());
            match address {
                "127.0.0.1:3334" => Ok(()),
                "192.168.12.2:0" => Err(io::Error::from(io::ErrorKind::AddrNotAvailable)),
                _ => Err(io::Error::from(io::ErrorKind::AddrInUse)),
            }
        });
        assert_eq!(
            addresses,
            ["127.0.0.1:3334", "192.168.12.2:0", "192.168.12.2:3334"]
        );
        assert_eq!(
            report.checks.loopback_video.status,
            BindAvailability::Available
        );
        assert_eq!(
            report.checks.referee_interface.status,
            BindAvailability::AddressUnavailable
        );
        assert_eq!(report.checks.referee_video.status, BindAvailability::InUse);
        assert_eq!(report.platform, std::env::consts::OS);
        assert_eq!(report.arch, std::env::consts::ARCH);
    }

    #[test]
    fn denied_and_unknown_are_distinct_and_one_failure_does_not_skip_other_checks() {
        let mut count = 0;
        let report = inspect_with(|_| {
            count += 1;
            Err(io::Error::from(if count == 1 {
                io::ErrorKind::PermissionDenied
            } else {
                io::ErrorKind::Other
            }))
        });
        assert_eq!(count, 3);
        assert_eq!(
            report.checks.loopback_video.status,
            BindAvailability::Denied
        );
        assert_eq!(
            report.checks.referee_video.status,
            BindAvailability::Unknown
        );
        let json = serde_json::to_value(report).unwrap();
        assert_eq!(json["checks"]["loopback_video"]["status"], "denied");
        assert_eq!(json["checks"]["referee_video"]["status"], "unknown");
    }
}
