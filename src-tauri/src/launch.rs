//! Single-use requests from the packaged loopback launcher. Accept only an
//! exact training or rehearsal flag and a known 2027 identity. No hosts, ports,
//! upstream commands or automatic takeover options are parsed.
use serde::Serialize;
use std::ffi::OsString;
use std::sync::Mutex;

/// Keep the original training response a bare number. Older clients cannot
/// mistake a rehearsal request for their ordinary simulator connection.
#[derive(Debug, Eq, PartialEq, Serialize)]
#[serde(untagged)]
pub enum LocalRequest {
    Training(u8),
    Rehearsal { rehearsal: u8 },
}

fn parse(mut args: impl Iterator<Item = OsString>) -> Option<LocalRequest> {
    let flag = args.next()?;
    if args.next().is_some() {
        return None;
    }
    let flag = flag.to_str()?;
    let (mode, id) = flag.split_once('=').unwrap_or((flag, "3"));
    let number = id.parse::<u8>().ok()?;
    if id != number.to_string()
        || !matches!(number, 1 | 3 | 4 | 6 | 7 | 101 | 103 | 104 | 106 | 107)
    {
        return None;
    }
    match mode {
        "--local-training" => Some(LocalRequest::Training(number)),
        "--local-rehearsal" => Some(LocalRequest::Rehearsal { rehearsal: number }),
        _ => None,
    }
}

pub struct LocalTraining(Mutex<Option<LocalRequest>>);
impl LocalTraining {
    pub fn current() -> Self {
        Self::new(std::env::args_os().skip(1))
    }
    fn new(args: impl Iterator<Item = OsString>) -> Self {
        Self(Mutex::new(parse(args)))
    }
    fn take(&self) -> Option<LocalRequest> {
        self.0.lock().ok()?.take()
    }
}

#[tauri::command]
pub fn take_local_training_request(
    request: tauri::State<'_, LocalTraining>,
) -> Option<LocalRequest> {
    request.take()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn create(args: &[&str]) -> LocalTraining {
        LocalTraining::new(args.iter().map(OsString::from))
    }

    #[test]
    fn only_a_standalone_local_identity_works_and_it_is_consumed_once() {
        for mode in ["--local-training", "--local-rehearsal"] {
            for id in [
                None,
                Some(1),
                Some(3),
                Some(4),
                Some(6),
                Some(7),
                Some(101),
                Some(103),
                Some(104),
                Some(106),
                Some(107),
            ] {
                let flag = id.map_or_else(|| mode.to_owned(), |id| format!("{mode}={id}"));
                let request = create(&[&flag]);
                let expected = if mode == "--local-training" {
                    json!(id.unwrap_or(3))
                } else {
                    json!({ "rehearsal": id.unwrap_or(3) })
                };
                assert_eq!(json!(request.take()), expected);
                assert_eq!(request.take(), None);
            }
            for invalid in [
                "",
                "0",
                "03",
                "+3",
                "-1",
                " 3",
                "3 ",
                "3=4",
                "2",
                "5",
                "102",
                "105",
                "108",
                "259",
                "referee",
                "competition",
                "3 --arm",
                "3\n",
            ] {
                assert_eq!(create(&[&format!("{mode}={invalid}")]).take(), None);
            }
        }
        for args in [
            &[][..],
            &["--other"],
            &["--competition"],
            &["--local-rehearsal", "--arm"],
            &["--local-rehearsal", "--local-training"],
            &["--local-rehearsal=3", "--keyboard"],
            &["--local-rehearsal=103", "--host=192.168.12.1"],
            &["--local-rehearsal=1", "--port=3333"],
            &["--local-training=101", "--port=3333"],
            &["--local-training", "--host=192.168.12.1"],
            &["--local-training", "--local-training"],
        ] {
            assert_eq!(create(args).take(), None);
        }
    }

    #[test]
    fn concurrent_webview_requests_can_consume_the_launch_only_once() {
        let request = create(&["--local-rehearsal=106"]);
        std::thread::scope(|scope| {
            let calls: Vec<_> = (0..8).map(|_| scope.spawn(|| request.take())).collect();
            let values: Vec<_> = calls
                .into_iter()
                .filter_map(|call| call.join().unwrap())
                .collect();
            assert_eq!(values, [LocalRequest::Rehearsal { rehearsal: 106 }]);
        });
    }
}
