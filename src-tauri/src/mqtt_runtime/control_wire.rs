//! Independent validation at the last boundary before RMUC 2027 control is published.
//! Only the scalar and byte-string fields in the terminal protocol are accepted.
//! The four downlinks may add fields. Uplinks are a closed set.

#[derive(Clone, Copy)]
enum Kind {
    UInt,
    Int,
    Bool,
    Float,
    Bytes,
}
use Kind::*;

#[derive(Clone, Copy)]
enum Field<'a> {
    Missing,
    Number(u32),
    Signed(i32),
    Flag(bool),
    Real(f32),
    Blob(&'a [u8]),
}
use Field::*;

// Canonical varints prevent overlong tags, truncated sign extension and values
// that a permissive protobuf reader might otherwise wrap into a different ID.
fn varint(input: &mut &[u8]) -> Option<u64> {
    let mut n = 0;
    for shift in (0..=63).step_by(7) {
        let (&byte, rest) = input.split_first()?;
        *input = rest;
        if shift == 63 && byte > 1 {
            return None;
        }
        n |= u64::from(byte & 0x7f) << shift;
        if byte < 128 {
            return (shift == 0 || byte != 0).then_some(n);
        }
    }
    None
}

fn take<'a>(input: &mut &'a [u8], n: usize) -> Option<&'a [u8]> {
    let (piece, rest) = input.split_at_checked(n)?;
    *input = rest;
    Some(piece)
}

fn blob<'a>(input: &mut &'a [u8]) -> Option<&'a [u8]> {
    let n = usize::try_from(varint(input)?).ok()?;
    take(input, n)
}

fn skip_extension(input: &mut &[u8], wire: u32) -> Option<()> {
    match wire {
        0 => {
            varint(input)?;
        }
        1 => {
            take(input, 8)?;
        }
        2 => {
            blob(input)?;
        }
        5 => {
            take(input, 4)?;
        }
        _ => return None,
    }
    Some(())
}

// Each of these schemas has a contiguous run of singular fields starting at 1.
// Reject duplicate known fields even if they agree. Field order is immaterial.
fn read<const N: usize>(
    mut input: &[u8],
    schema: [Kind; N],
    downlink: bool,
) -> Option<[Field<'_>; N]> {
    let mut fields = [Missing; N];
    while !input.is_empty() {
        let tag = u32::try_from(varint(&mut input)?).ok()?;
        let index = ((tag >> 3) as usize).checked_sub(1)?;
        let wire = tag & 7;
        if downlink && index >= N {
            skip_extension(&mut input, wire)?;
            continue;
        }
        if !matches!(fields.get(index)?, Missing) {
            return None;
        }
        fields[index] = match (schema[index], wire) {
            (UInt, 0) => Number(u32::try_from(varint(&mut input)?).ok()?),
            (Int, 0) => {
                // int32, not sint32: negative values are sign-extended to 64 bits.
                let n = varint(&mut input)?;
                if n as i32 as u64 != n {
                    return None;
                }
                Signed(n as i32)
            }
            (Bool, 0) => Flag(match varint(&mut input)? {
                0 => false,
                1 => true,
                _ => return None,
            }),
            (Float, 5) => {
                let n = f32::from_le_bytes(take(&mut input, 4)?.try_into().ok()?);
                if !n.is_finite() {
                    return None;
                }
                Real(n)
            }
            (Bytes, 2) => Blob(blob(&mut input)?),
            _ => return None,
        };
    }
    Some(fields)
}

fn valid_id(id: u16) -> bool {
    matches!(id, 1 | 3 | 4 | 6 | 7 | 101 | 103 | 104 | 106 | 107)
}

/// RobotStaticStatus §2.2.10. A dead robot still has an identity for respawn.
pub(super) fn robot_status(bytes: &[u8]) -> Option<(u16, bool)> {
    let [connection, field, life, Number(id), ..] = read(
        bytes,
        [
            UInt, UInt, UInt, UInt, UInt, UInt, UInt, UInt, UInt, UInt, Float, UInt, UInt, UInt,
        ],
        true,
    )?
    else {
        return None;
    };
    let id = u16::try_from(id).ok()?;
    if !valid_id(id)
        || matches!(connection, Number(2..))
        || matches!(field, Number(2..))
        || matches!(life, Number(3..))
    {
        return None;
    }
    // Absence is not a protobuf default here. In particular field_state=0
    // must be explicitly present. The commander's terminal has no ground
    // unit life requirement, but an explicit death still stops direct input.
    let ready = matches!(connection, Number(1))
        && matches!(field, Number(0))
        && if id % 100 == 6 {
            !matches!(life, Number(2))
        } else {
            matches!(life, Number(1))
        };
    Some((id, ready))
}

/// GameStatus §2.2.3. Keep an absent countdown distinct from the explicit end.
#[derive(Debug, PartialEq, Eq)]
pub(super) struct GameStatus {
    pub(super) round: Option<u32>,
    pub(super) stage: u32,
    pub(super) paused: bool,
    pub(super) remaining: Option<i32>,
}

pub(super) fn game_status(bytes: &[u8]) -> Option<GameStatus> {
    // Fields 9/10 (result and end reason) only carry meaning in settlement
    // stage 5, which the control gate always refuses, including aborts.
    let [round, _, _, _, Number(stage @ 0..=5), remaining, _, paused, ..] = read(
        bytes,
        [UInt, UInt, UInt, UInt, UInt, Int, Int, Bool, UInt, UInt],
        true,
    )?
    else {
        return None;
    };
    let round = match round {
        Number(0) => return None,
        Number(n) => Some(n),
        _ => None,
    };
    let remaining = if let Signed(n) = remaining {
        Some(n)
    } else {
        None
    };
    Some(GameStatus {
        round,
        stage,
        paused: matches!(paused, Flag(true)),
        remaining,
    })
}

/// DartSelectTargetStatusSync §2.2.30. Do not infer either field.
pub(super) fn dart_status(bytes: &[u8]) -> Option<(u32, u32)> {
    let [Number(target @ 1..=5), Number(open @ 0..=2)] = read(bytes, [UInt, UInt], true)? else {
        return None;
    };
    Some((target, open))
}

/// Event §2.2.7, code 9: the first parameter is the team that scored.
/// Only a complete, unambiguous pair may count towards the §5.7.3 exception.
pub(super) fn own_outpost_hit(bytes: &[u8], client_id: u16) -> bool {
    let Some([Signed(9), Blob(pair)]) = read(bytes, [Int, Bytes], true) else {
        return false;
    };
    valid_id(client_id) && pair == if client_id > 100 { b"2,1" } else { b"1,1" }
}

/// DartCommand §2.2.29. Presence matters when selecting a target or closing the gate.
pub(super) fn dart_command(bytes: &[u8]) -> Option<(Option<u32>, Option<bool>, bool)> {
    if bytes.is_empty() {
        return None;
    }
    let [target, open, launch] = read(bytes, [UInt, Bool, Bool], false)?;
    let target = match target {
        Number(n @ 1..=5) => Some(n),
        Missing => None,
        _ => return None,
    };
    let open = if let Flag(value) = open {
        Some(value)
    } else {
        None
    };
    Some((target, open, matches!(launch, Flag(true))))
}

fn write_varint(out: &mut Vec<u8>, mut n: u64) {
    while n >= 0x80 {
        out.push(n as u8 | 0x80);
        n >>= 7;
    }
    out.push(n as u8);
}

/// KeyboardMouseControl §2.2.1. Buttons use the DOM mask (left=1, right=2, middle=4).
pub(super) fn encode_keyboard(movement: [i32; 3], keys: u16, buttons: u8) -> Vec<u8> {
    let mut out = Vec::with_capacity(43);
    for (tag, delta) in [8, 16, 24].into_iter().zip(movement) {
        out.push(tag);
        write_varint(&mut out, delta as u64);
    }
    out.extend_from_slice(&[32, buttons & 1, 40, (buttons >> 1) & 1, 48]);
    write_varint(&mut out, u64::from(keys));
    out.extend_from_slice(&[56, (buttons >> 2) & 1]);
    out
}

pub(super) fn neutral() -> Vec<u8> {
    encode_keyboard([0; 3], 0, 0)
}

// Keep the fields that affect sender eligibility after checking the entire frame.
enum Command {
    Keyboard,
    Custom,
    Map { only_self: bool },
    Assembly,
    Performance { infantry: bool, sentry: bool },
    Common(u32),
    Rune,
    Dart,
    Sentry,
}

fn ground(id: u32) -> bool {
    matches!(id, 1 | 3 | 4 | 7 | 101 | 103 | 104 | 107)
}

fn map_command(bytes: &[u8], sender: u16) -> Option<Command> {
    let [Number(scope @ 0..=2), Blob(ids), Number(mode @ 1..=4), enemy, letter, Number(kind), x, y] =
        read(
            bytes,
            [UInt, Bytes, UInt, UInt, UInt, UInt, Float, Float],
            false,
        )?
    else {
        return None;
    };
    if ids.len() != 7 {
        return None;
    }
    let count = ids.iter().take_while(|&&id| id != 0).count();
    if (scope == 0) != (count > 0) || ids[count..].iter().any(|&id| id != 0) {
        return None;
    }
    for (i, &id) in ids[..count].iter().enumerate() {
        if !ground(u32::from(id)) || (sender > 100) != (id > 100) || ids[..i].contains(&id) {
            return None;
        }
    }
    // Only the custom mark carries an ASCII letter: C–L, N, O, Q–Z.
    if !matches!(
        (mode, letter),
        (4, Number(67..=76 | 78 | 79 | 81..=90)) | (1..=3, Missing | Number(0))
    ) {
        return None;
    }
    // Tournament map (§1.3.1, table 1-35): x/y are metres, not the dm used by paths.
    match (kind, enemy, x, y) {
        (1, Missing | Number(0), Real(x), Real(y))
            if (0.0..=28.0).contains(&x) && (0.0..=15.0).contains(&y) => {}
        (2, Number(id), Missing | Real(0.0), Missing | Real(0.0))
            if ground(id) && (id > 100) != (sender > 100) => {}
        _ => return None,
    }
    Some(Command::Map {
        only_self: count == 1 && u16::from(ids[0]) == sender,
    })
}

fn parse_command(topic: &str, bytes: &[u8], client_id: u16) -> Option<Command> {
    // A 60-byte CustomControl plus its tag and length is the largest possible uplink.
    if !valid_id(client_id) || !(1..=62).contains(&bytes.len()) {
        return None;
    }
    Some(match topic {
        "KeyboardMouseControl" => {
            let fields = read(bytes, [Int, Int, Int, Bool, Bool, UInt, Bool], false)?;
            if !matches!(
                fields,
                [
                    Signed(_),
                    Signed(_),
                    Signed(_),
                    Flag(_),
                    Flag(_),
                    Number(0..=65535),
                    Flag(_)
                ]
            ) {
                return None;
            }
            Command::Keyboard
        }
        "CustomControl" => {
            let [Blob(payload)] = read(bytes, [Bytes], false)? else {
                return None;
            };
            if !(1..=60).contains(&payload.len()) {
                return None;
            }
            Command::Custom
        }
        "MapClickCmd" => return map_command(bytes, client_id),
        "AssemblyCommand" => match read(bytes, [UInt, UInt], false)? {
            [Number(0..=2), Number(1..=4)] | [Number(2), Missing] => Command::Assembly,
            _ => return None,
        },
        "RobotPerformanceSelectionCommand" => {
            let [shooter, chassis, control] = read(bytes, [UInt, UInt, UInt], false)?;
            if !matches!(shooter, Missing | Number(1..=2))
                || !matches!(chassis, Missing | Number(1..=2))
                || !matches!(control, Missing | Number(0..=1))
            {
                return None;
            }
            Command::Performance {
                infantry: !matches!((shooter, chassis), (Missing, Missing)),
                sentry: !matches!(control, Missing),
            }
        }
        "CommonCommand" => match read(bytes, [UInt, UInt], false)? {
            // Per-team ceilings in table 5-7, not an estimate of remaining allowance.
            [Number(1), Number(n @ 10..=1000)] if n % 10 == 0 => Command::Common(1),
            [Number(2), Number(1..=100)] => Command::Common(2),
            [Number(cmd @ 3..=6), Missing | Number(0)] => Command::Common(cmd),
            _ => return None,
        },
        "RuneActivateCommand" if bytes == [8, 1] => Command::Rune,
        "DartCommand" => {
            dart_command(bytes)?;
            Command::Dart
        }
        "SentryCtrlCommand" => match read(bytes, [UInt], false)? {
            [Number(1 | 3..=12)] => Command::Sentry,
            _ => return None,
        },
        _ => return None,
    })
}

fn checked(topic: &str, bytes: &[u8], client_id: u16) -> Result<Command, String> {
    parse_command(topic, bytes, client_id)
        .ok_or_else(|| "上行主题、身份或报文字段不符合 2027 终端协议".to_owned())
}

pub(super) fn validate(topic: &str, bytes: &[u8], client_id: u16) -> Result<(), String> {
    checked(topic, bytes, client_id).map(|_| ())
}

/// Enforce the application's RMUC 2027 role policy as well as the wire format.
/// The controller separately checks phase, freshness, authority and rate.
pub(super) fn validate_role(topic: &str, bytes: &[u8], client_id: u16) -> Result<(), String> {
    let command = checked(topic, bytes, client_id)?;
    let role = client_id % 100;
    let allowed = match command {
        Command::Keyboard => role != 7,
        Command::Custom => true,
        Command::Map { only_self } => role == 6 || only_self,
        Command::Assembly => role == 1,
        Command::Performance { infantry, sentry } => match role {
            3 | 4 => infantry && !sentry,
            6 | 7 => sentry && !infantry,
            _ => false,
        },
        Command::Common(1) | Command::Rune => matches!(role, 3 | 4),
        Command::Common(2) => role == 1,
        Command::Common(_) => matches!(role, 1 | 3 | 4),
        Command::Dart => role == 6,
        Command::Sentry => matches!(role, 6 | 7),
    };
    allowed
        .then_some(())
        .ok_or_else(|| "当前连接机体不能发送此指令或所选参数".to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    const KEYBOARD: &str = "KeyboardMouseControl";
    const MAP: &str = "MapClickCmd";
    const SELECTION: &str = "RobotPerformanceSelectionCommand";

    fn rejects(topic: &str, cases: &[&[u8]]) {
        for bytes in cases {
            assert!(validate(topic, bytes, 3).is_err(), "{topic} {bytes:?}");
        }
    }

    #[test]
    fn all_nine_topics_reject_empty_unknown_and_repeated_fields() {
        let keys = neutral();
        let cases: [(&str, &[u8]); 9] = [
            (KEYBOARD, &keys),
            ("CustomControl", &[10, 1, 255]),
            (
                MAP,
                &[8, 0, 18, 7, 3, 0, 0, 0, 0, 0, 0, 24, 1, 32, 101, 48, 2],
            ),
            ("AssemblyCommand", &[16, 4, 8, 0]),
            (SELECTION, &[8, 2, 16, 1, 24, 0]),
            ("CommonCommand", &[16, 10, 8, 1]),
            ("RuneActivateCommand", &[8, 1]),
            ("DartCommand", &[8, 5, 16, 1, 24, 0]),
            ("SentryCtrlCommand", &[8, 7]),
        ];
        for (topic, valid) in cases {
            validate(topic, valid, 3).unwrap();
            rejects(
                topic,
                &[&[], &[valid, &[120, 0]].concat(), &[valid, valid].concat()],
            );
        }
        for name in ["", "GameStatus", "commoncommand", "CommonCommand ", "#"] {
            rejects(name, &[&[8, 3]]);
        }
        for unknown in [0, 2, 5, 8, 100, 105, 108, 203, u16::MAX] {
            assert!(validate_role("CustomControl", &[10, 1, 1], unknown).is_err());
        }
    }

    #[test]
    fn keyboard_wire_has_presence_for_zero_and_protobuf_int32_sign_extension() {
        assert_eq!(neutral(), [8, 0, 16, 0, 24, 0, 32, 0, 40, 0, 48, 0, 56, 0]);
        assert_eq!(
            encode_keyboard([-2, 127, 128], u16::MAX, 5),
            [
                8, 254, 255, 255, 255, 255, 255, 255, 255, 255, 1, 16, 127, 24, 128, 1, 32, 1, 40,
                0, 48, 255, 255, 3, 56, 1
            ]
        );
        let keys = encode_keyboard([i32::MIN, i32::MAX, -1], u16::MAX, 2);
        validate_role(KEYBOARD, &keys, 103).unwrap();
        assert_eq!(
            &keys[keys.len() - 10..],
            [32, 0, 40, 1, 48, 255, 255, 3, 56, 0]
        );
        for len in 0..keys.len() {
            assert!(validate(KEYBOARD, &keys[..len], 3).is_err());
        }
        let reversed: Vec<u8> = neutral()
            .as_chunks::<2>()
            .0
            .iter()
            .rev()
            .flatten()
            .copied()
            .collect();
        validate(KEYBOARD, &reversed, 3).unwrap();
    }

    #[test]
    fn keyboard_refuses_partial_masks_false_encodings_and_noncanonical_int32() {
        let zero = neutral();
        for index in [7, 9, 13] {
            let mut bad = zero.clone();
            bad[index] = 2;
            rejects(KEYBOARD, &[&bad]);
        }
        let oversized = [&zero[..11], &[128, 128, 4], &zero[12..]].concat();
        let truncated_sign = [&[8, 255, 255, 255, 255, 15], &zero[2..]].concat();
        let positive_overflow = [&[8, 128, 128, 128, 128, 8], &zero[2..]].concat();
        rejects(
            KEYBOARD,
            &[&[48, 1], &oversized, &truncated_sign, &positive_overflow],
        );
    }

    #[test]
    fn every_keyboard_bitmap_round_trips_with_relative_axes_and_dom_buttons() {
        for keys in 0..=u16::MAX {
            let delta = i32::from(keys) - 32768;
            let buttons = (keys & 7) as u8;
            let payload = encode_keyboard([delta, -delta, 0], keys, buttons);
            let [Signed(x), Signed(y), Signed(0), Flag(left), Flag(right), Number(keys_out), Flag(middle)] =
                read(&payload, [Int, Int, Int, Bool, Bool, UInt, Bool], false).unwrap()
            else {
                panic!("missing keyboard sample for {keys}")
            };
            assert_eq!((x, y, keys_out), (delta, -delta, u32::from(keys)));
            assert_eq!(
                (left, right, middle),
                (buttons & 1 != 0, buttons & 2 != 0, buttons & 4 != 0)
            );
        }
    }

    #[test]
    fn malformed_tags_wire_types_and_lengths_cannot_be_reinterpreted() {
        rejects(
            "SentryCtrlCommand",
            &[
                &[0, 7],
                &[10, 1, 7],
                &[8, 135, 0],
                &[136, 0, 7],
                &[8, 135],
                &[8, 135, 128, 128, 128, 16],
                &[136, 128, 128, 128, 16, 7],
                &[8, 135, 128, 128, 128, 128, 128, 128, 128, 128, 2],
            ],
        );
        rejects(
            "CustomControl",
            &[
                &[10, 0],
                &[10, 1],
                &[10, 2, 1],
                &[10, 129, 0, 1],
                &[8, 1],
                &[10, 255, 255, 255, 255, 255, 255, 255, 255, 255, 1],
            ],
        );
        for n in 0..=61u8 {
            let mut data = vec![10, n];
            data.resize(usize::from(n) + 2, 0x80);
            assert_eq!(
                validate("CustomControl", &data, 107).is_ok(),
                (1..=60).contains(&n)
            );
        }
    }

    fn coordinate(x: f32, y: f32) -> Vec<u8> {
        let mut record = vec![8, 0, 18, 7, 1, 7, 0, 0, 0, 0, 0, 24, 4, 40, b'C', 48, 1, 61];
        record.extend_from_slice(&x.to_le_bytes());
        record.push(69);
        record.extend_from_slice(&y.to_le_bytes());
        record
    }

    #[test]
    fn map_checks_metres_custom_letters_and_exclusive_target() {
        for (x, y) in [(0.0, 0.0), (28.0, 15.0), (12.25, 10.1)] {
            validate_role(MAP, &coordinate(x, y), 6).unwrap();
        }
        for (x, y) in [
            (-0.1, 1.0),
            (28.01, 0.0),
            (0.0, 15.01),
            (1.0, -1.0),
            (f32::NAN, 1.0),
            (0.0, f32::INFINITY),
        ] {
            assert!(validate(MAP, &coordinate(x, y), 6).is_err());
        }
        let mut map = coordinate(1.0, 0.0);
        for letter in 0..=127 {
            map[14] = letter;
            assert_eq!(
                validate(MAP, &map, 6).is_ok(),
                b"CDEFGHIJKLNOQRSTUVWXYZ".contains(&letter)
            );
        }
        map[14] = b'Z';
        map.extend([32, 101]);
        assert!(validate(MAP, &map, 6).is_err());
        map[16] = 2;
        assert!(validate(MAP, &map, 6).is_err());
        map[18..22].copy_from_slice(&0.0f32.to_le_bytes());
        validate(MAP, &map, 6).unwrap();
    }

    #[test]
    fn map_keeps_team_direction_padding_and_dispatch_scope() {
        let mut map = [8, 0, 18, 7, 103, 0, 0, 0, 0, 0, 0, 24, 1, 32, 4, 48, 2];
        validate_role(MAP, &map, 103).unwrap();
        validate_role(MAP, &map, 106).unwrap();
        assert!(validate_role(MAP, &map, 104).is_err());
        assert!(validate(MAP, &map, 3).is_err());
        for (idx, bad) in [
            (1, 1),
            (3, 6),
            (4, 0),
            (4, 3),
            (5, 103),
            (6, 104),
            (12, 0),
            (14, 107),
            (16, 1),
        ] {
            let mut invalid = map;
            invalid[idx] = bad;
            assert!(validate(MAP, &invalid, 106).is_err());
        }
        map[5] = 104;
        assert!(validate_role(MAP, &map, 103).is_err());
        validate_role(MAP, &map, 106).unwrap();
        map[4..11].fill(0);
        for scope in [1, 2] {
            map[1] = scope;
            validate_role(MAP, &map, 106).unwrap();
            assert!(validate_role(MAP, &map, 103).is_err());
        }
    }

    #[test]
    fn range_checks_cover_all_one_shot_commands() {
        rejects(
            "AssemblyCommand",
            &[&[8, 0], &[8, 1, 16, 5], &[8, 2, 16, 0], &[8, 3]],
        );
        validate("AssemblyCommand", &[8, 2], 1).unwrap();
        rejects(SELECTION, &[&[8, 0], &[16, 3], &[24, 2]]);
        rejects(
            "CommonCommand",
            &[
                &[8, 0],
                &[8, 7],
                &[8, 1],
                &[8, 1, 16, 0],
                &[8, 1, 16, 11],
                &[8, 1, 16, 242, 7],
                &[8, 2, 16, 0],
                &[8, 2, 16, 101],
                &[8, 5, 16, 1],
            ],
        );
        validate("CommonCommand", &[8, 1, 16, 232, 7], 3).unwrap();
        validate("CommonCommand", &[8, 2, 16, 100], 1).unwrap();
        rejects("RuneActivateCommand", &[&[8, 0], &[8, 2]]);
        for cmd in 0..=13 {
            assert_eq!(
                validate("SentryCtrlCommand", &[8, cmd], 7).is_ok(),
                matches!(cmd, 1 | 3..=12)
            );
        }
    }

    #[test]
    fn command_authority_is_bound_to_the_numeric_connection_on_both_teams() {
        fn check(topic: &str, bytes: &[u8], allowed: &[u16]) {
            for role in [1, 3, 4, 6, 7] {
                for id in [role, 100 + role] {
                    assert_eq!(
                        validate_role(topic, bytes, id).is_ok(),
                        allowed.contains(&role),
                        "{topic} {bytes:?} as {id}"
                    );
                }
            }
        }
        check(KEYBOARD, &neutral(), &[1, 3, 4, 6]);
        check("CustomControl", &[10, 1, 0], &[1, 3, 4, 6, 7]);
        check("AssemblyCommand", &[8, 1, 16, 2], &[1]);
        check(SELECTION, &[8, 1], &[3, 4]);
        check(SELECTION, &[16, 2], &[3, 4]);
        check(SELECTION, &[24, 0], &[6, 7]);
        check(SELECTION, &[16, 1, 24, 1], &[]);
        check("CommonCommand", &[8, 1, 16, 10], &[3, 4]);
        check("CommonCommand", &[8, 2, 16, 1], &[1]);
        for n in 3..=6 {
            check("CommonCommand", &[8, n], &[1, 3, 4]);
            check("CommonCommand", &[8, n, 16, 0], &[1, 3, 4]);
        }
        check("RuneActivateCommand", &[8, 1], &[3, 4]);
        check("DartCommand", &[16, 0], &[6]);
        check("SentryCtrlCommand", &[8, 8], &[6, 7]);
    }

    #[test]
    fn robot_status_preserves_identity_but_revokes_unavailable_keyboard() {
        assert_eq!(robot_status(&[32, 106]), Some((106, false)));
        assert_eq!(robot_status(&[32, 106, 8, 1, 16, 0]), Some((106, true)));
        assert_eq!(
            robot_status(&[32, 3, 24, 0, 8, 1, 16, 0, 93, 0, 0, 128, 63]),
            Some((3, false))
        );
        assert_eq!(
            robot_status(&[32, 3, 24, 1, 8, 1, 16, 0, 93, 0, 0, 128, 63]),
            Some((3, true))
        );
        for flag in [[8, 0], [16, 1], [24, 2]] {
            assert_eq!(robot_status(&[32, 3, flag[0], flag[1]]), Some((3, false)));
        }
        for flag in [[8, 2], [16, 2], [24, 3], [32, 3], [32, 4], [88, 1]] {
            assert!(robot_status(&[32, 3, flag[0], flag[1]]).is_none());
        }
        assert!(robot_status(&[8, 1]).is_none());
        assert!(robot_status(&[32, 5]).is_none());
        assert!(robot_status(&[32, 131, 128, 4]).is_none());
        assert!(robot_status(&[32, 3, 93, 0, 0, 128, 127]).is_none());
    }

    #[test]
    fn direct_input_requires_explicit_connection_field_and_ground_robot_life() {
        for id in [1, 3, 4, 6, 7, 101, 103, 104, 106, 107] {
            for connection in [None, Some(0), Some(1)] {
                for field in [None, Some(0), Some(1)] {
                    for life in [None, Some(0), Some(1), Some(2)] {
                        let mut data = vec![32, id];
                        for (tag, value) in [(8, connection), (16, field), (24, life)] {
                            if let Some(value) = value {
                                data.extend([tag, value]);
                            }
                        }
                        let alive = life == Some(1) || (id % 100 == 6 && life != Some(2));
                        let ready = connection == Some(1) && field == Some(0) && alive;
                        assert_eq!(
                            robot_status(&data),
                            Some((u16::from(id), ready)),
                            "{data:?}"
                        );
                    }
                }
            }
        }
    }

    fn clock(stage: u32, paused: bool, remaining: Option<i32>) -> Option<GameStatus> {
        Some(GameStatus {
            stage,
            paused,
            remaining,
            round: None,
        })
    }

    #[test]
    fn game_clock_treats_zero_as_present_and_stage_as_mandatory() {
        for stage in 0..=5 {
            assert_eq!(
                game_status(&[40, stage]),
                clock(u32::from(stage), false, None)
            );
        }
        assert_eq!(
            game_status(&[64, 1, 48, 164, 3, 40, 4]),
            clock(4, true, Some(420))
        );
        assert_eq!(
            game_status(&[40, 4, 48, 0, 64, 0]),
            clock(4, false, Some(0))
        );
        let negative = [40, 4, 48, 255, 255, 255, 255, 255, 255, 255, 255, 255, 1];
        assert_eq!(game_status(&negative), clock(4, false, Some(-1)));
        for invalid in [
            &[][..],
            &[48, 10],
            &[8, 0, 40, 4],
            &[8, 2, 40, 4, 8, 1],
            &[40, 6],
            &[40, 4, 64, 2],
            &[40, 4, 40, 3],
        ] {
            assert!(game_status(invalid).is_none());
        }
    }

    #[test]
    fn game_round_is_optional_but_one_based_and_settlement_fields_cannot_override_stage() {
        let game = game_status(&[48, 90, 40, 4, 8, 3, 72, 255, 1, 80, 255, 1]).unwrap();
        assert_eq!(game.round, Some(3));
        assert_eq!(game.remaining, Some(90));
        for reason in [0, 1, 5, 6, 7, 8] {
            assert_eq!(
                game_status(&[40, 4, 48, 5, 72, 0, 80, reason]),
                clock(4, false, Some(5))
            );
            assert_eq!(
                game_status(&[40, 5, 72, 1, 80, reason]),
                clock(5, false, None)
            );
        }
    }

    #[test]
    fn downlink_skips_well_formed_extensions_but_checks_all_known_fields_and_trailing_bytes() {
        for extension in [
            &[88, 1][..],
            &[89, 0, 0, 0, 0, 0, 0, 0, 0],
            &[90, 2, 40, 3],
            &[93, 0, 0, 0, 0],
        ] {
            let bytes = [&[40, 4], extension].concat();
            assert_eq!(game_status(&bytes), clock(4, false, None));
            for end in 3..bytes.len() {
                assert!(game_status(&bytes[..end]).is_none());
            }
        }
        for extension in [[0, 1], [10, 0], [91, 0], [94, 0], [95, 0], [88, 128]] {
            assert!(game_status(&[40, 4, extension[0], extension[1]]).is_none());
        }
    }

    #[test]
    fn dart_commands_distinguish_absent_from_false_and_status_requires_both_fields() {
        assert_eq!(dart_command(&[8, 2]), Some((Some(2), None, false)));
        assert_eq!(dart_command(&[16, 0]), Some((None, Some(false), false)));
        assert_eq!(dart_command(&[16, 1]), Some((None, Some(true), false)));
        assert_eq!(dart_command(&[24, 1, 8, 5]), Some((Some(5), None, true)));
        assert_eq!(dart_status(&[16, 2, 8, 1]), Some((1, 2)));
        for invalid in [&[][..], &[8, 0], &[8, 6], &[16, 2], &[24, 2], &[8, 4, 8, 4]] {
            assert!(dart_command(invalid).is_none());
        }
        for invalid in [&[8, 3][..], &[16, 0], &[8, 1, 16, 3], &[8, 6, 16, 0]] {
            assert!(dart_status(invalid).is_none());
        }
    }

    #[test]
    fn only_an_unambiguous_friendly_dart_hit_on_the_outpost_counts() {
        let red = [8, 9, 18, 3, b'1', b',', b'1'];
        let blue = [18, 3, b'2', b',', b'1', 8, 9];
        assert!(own_outpost_hit(&red, 6));
        assert!(own_outpost_hit(&blue, 106));
        assert!(!own_outpost_hit(&red, 106));
        assert!(!own_outpost_hit(&blue, 6));
        assert!(!own_outpost_hit(&red, 0));
        assert!(!own_outpost_hit(&[8, 2, 18, 3, b'1', b',', b'1'], 6));
        assert!(!own_outpost_hit(&[&red[..], &[8, 9]].concat(), 6));
        assert!(!own_outpost_hit(&[&red[..], &[18, 0]].concat(), 6));
        for param in ["1,2", "1,11", "1,1,2", "", "1", "1, 1", "+1,1", "1,1\0"] {
            let mut payload = vec![8, 9, 18, param.len() as u8];
            payload.extend_from_slice(param.as_bytes());
            assert!(!own_outpost_hit(&payload, 6));
        }
    }
}
