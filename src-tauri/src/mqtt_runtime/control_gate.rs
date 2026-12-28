//! Rules local to one connected 2027 terminal. No source, arm state or pending
//! keyboard input is inherited from a previous CONNACK.
use super::control_wire;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, HashMap, VecDeque};
use std::time::{Duration, Instant};

pub(super) const KEY: &str = "KeyboardMouseControl";
const MAP: &str = "MapClickCmd";
pub(super) const TICK: Duration = Duration::from_nanos(13_333_334);
pub(super) const INPUT_TIMEOUT: Duration = Duration::from_millis(120);
const UI_TIMEOUT: Duration = Duration::from_millis(900);
const GAME_TIMEOUT: Duration = Duration::from_millis(1000);
const ROBOT_TIMEOUT: Duration = Duration::from_secs(3);
const DART_TIMEOUT: Duration = Duration::from_millis(2500);
const DART_COOLDOWN: Duration = Duration::from_secs(15);

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ControlRequest {
    pub(super) connection_id: String,
    pub(super) sent_at: i64,
    pub(super) action: Action,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "op", rename_all = "camelCase", deny_unknown_fields)]
pub(super) enum Action {
    Status {
        epoch: Option<u32>,
    },
    Arm {
        epoch: u32,
        robot: u16,
        real: bool,
        keyboard: bool,
    },
    Disarm,
    Start {
        epoch: u32,
    },
    Stop {
        epoch: u32,
    },
    Input {
        epoch: u32,
        serial: u32,
        motion: [i32; 3],
        keys: u16,
        buttons: u8,
    },
    Command {
        epoch: u32,
        serial: u32,
        topic: String,
        payload: Vec<u8>,
        // Local review context only. This never becomes an MQTT field.
        #[serde(rename = "expectedDartTarget")]
        expected_dart_target: Option<u32>,
    },
}

impl ControlRequest {
    pub fn requires_focus(&self) -> bool {
        matches!(
            self.action,
            Action::Arm { .. }
                | Action::Start { .. }
                | Action::Command { .. }
                | Action::Input { .. }
                | Action::Status { epoch: Some(_) }
        )
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ControlStatus {
    connection_id: String,
    pub(super) epoch: u32,
    revision: u64,
    real: bool,
    robot: u16,
    stage: Option<u32>,
    dart_switch: bool,
    dart_pending: Option<&'static str>,
    dart_open_block: Option<&'static str>,
    remaining: Option<i32>,
    pub(super) armed: bool,
    keyboard: bool,
    pub(super) driving: bool,
    arm_block: Option<&'static str>,
    drive_block: Option<&'static str>,
    reason: &'static str,
    release: &'static str,
    frames: u64,
    input_acked: u64,
    pending_inputs: usize,
    hz: f32,
    longest_gap_ms: f32,
    last_keys: u16,
    buttons: u8,
    commands: u32,
    command_serial: u32,
    map_cooldown_ms: u64,
    acknowledged: u32,
    unconfirmed: u32,
    subscriptions: usize,
    game_age_ms: Option<u64>,
    robot_age_ms: Option<u64>,
    observed_id: Option<u16>,
}

#[derive(Default)]
struct Input {
    serial: u32,
    motion: [i32; 3],
    keys: u16,
    buttons: u8,
}

struct Game {
    stage: u32,
    paused: bool,
    remaining: Option<i32>,
    at: Instant,
}

struct Robot {
    id: u16,
    can_drive: bool,
    at: Instant,
}

// PUBACK is a transport receipt, never evidence that the requested target
// or physical door has changed. A subsequent status must show that change.
#[derive(Clone, Copy)]
enum DartFeedback {
    Target(u32),
    Open(u32),
    Closed,
    AfterLaunch,
}

impl DartFeedback {
    fn matches(self, target: u32, door: u32) -> bool {
        match self {
            Self::Target(id) => target == id,
            Self::Open(id) => target == id && door == 2,
            Self::Closed => door == 0,
            Self::AfterLaunch => true,
        }
    }

    fn description(self) -> &'static str {
        match self {
            Self::Target(_) => "等待飞镖目标切换回传",
            Self::Open(_) => "等待飞镖目标与闸门完全开启回传",
            Self::Closed => "等待飞镖闸门关闭回传",
            Self::AfterLaunch => "等待发射后的飞镖状态回传",
        }
    }
}

// §5.7.3. Count observed open cycles, never guessed deliveries or repeated
// 1 Hz telemetry. An invalid sample is not evidence that the door closed.
#[derive(Default)]
struct DartWindow {
    openings: u8,
    active: bool,
    closed_at: Option<Instant>,
}

impl DartWindow {
    fn observe(&mut self, door: u32, now: Instant) {
        if door != 0 && !self.active {
            self.openings = self.openings.saturating_add(1);
        } else if door == 0 && self.active {
            self.closed_at = Some(now);
        }
        self.active = door != 0;
    }

    fn block(&self, remaining: Option<i32>, now: Instant) -> Option<&'static str> {
        // The rules' 比赛时刻说明 maps "after X minutes Y seconds" to
        // (6-X):(59-Y) on the official seven-minute clock, not 7:00-X:Y.
        match (self.openings, remaining) {
            (2.., _) => Some("本局已观察到两次飞镖开门"),
            (_, None) => Some("等待比赛倒计时，暂不能开门"),
            (_, Some(..=0)) => Some("本局倒计时已结束"),
            (0, Some(390..)) => Some("首次开门需等倒计时至 6:29"),
            (1, Some(180..)) => Some("第二次开门需等倒计时至 2:59"),
            _ if self
                .closed_at
                .is_some_and(|at| elapsed(now, at) < DART_COOLDOWN) =>
            {
                Some("首次关门后冷却 15 秒")
            }
            _ => None,
        }
    }
}

pub(super) struct Gate {
    pub(super) connection_id: String,
    epoch: u32,
    revision: u64,
    real: bool,
    pub(super) id: u16,
    game: Option<Game>,
    round: Option<u32>,
    robot: Option<Robot>,
    dart: Option<(u32, u32, Instant)>,
    dart_pending: Option<DartFeedback>,
    dart_window: DartWindow,
    dart_hit: bool,
    switched: bool,
    pub(super) granted: BTreeSet<String>,
    pub(super) armed: bool,
    keyboard: bool,
    pub(super) driving: bool,
    ui: Option<Instant>,
    input_at: Option<Instant>,
    output_at: Option<Instant>,
    input: Input,
    previous: Option<Instant>,
    pub(super) release_pending: bool,
    release: &'static str,
    reason: &'static str,
    frames: u64,
    input_acked: u64,
    pending_inputs: usize,
    recent: VecDeque<Instant>,
    longest_gap: Duration,
    first_frame: bool,
    sent: HashMap<String, Instant>,
    command_serial: u32,
    pub(super) commands: u32,
    pub(super) acknowledged: u32,
    pub(super) unconfirmed: u32,
}
fn elapsed(now: Instant, at: Instant) -> Duration {
    now.saturating_duration_since(at)
}
impl Gate {
    pub(super) fn new(real: bool, id: u16) -> Self {
        Self {
            connection_id: String::new(),
            epoch: 1,
            revision: 0,
            real,
            id,
            game: None,
            round: None,
            robot: None,
            dart: None,
            dart_pending: None,
            dart_window: DartWindow::default(),
            dart_hit: false,
            switched: false,
            granted: BTreeSet::new(),
            armed: false,
            keyboard: false,
            driving: false,
            ui: None,
            input_at: None,
            output_at: None,
            input: Input::default(),
            previous: None,
            release_pending: false,
            release: "尚未启动",
            reason: "等待身份与比赛状态",
            frames: 0,
            input_acked: 0,
            pending_inputs: 0,
            recent: VecDeque::new(),
            longest_gap: Duration::ZERO,
            first_frame: false,
            sent: HashMap::new(),
            command_serial: 0,
            commands: 0,
            acknowledged: 0,
            unconfirmed: 0,
        }
    }
    fn rotate(&mut self) {
        self.epoch = self.epoch.wrapping_add(1);
    }
    pub(super) fn connect(&mut self, id: String) {
        self.disconnect();
        self.connection_id = id;
        self.reason = "未接管，请核对身份和输入来源";
    }
    pub(super) fn disconnect(&mut self) {
        self.disarm("连接中断，已撤销接管");
        if self.release_pending {
            self.release = "链路中断，归零未送达";
            self.release_pending = false;
        } else if self.pending_inputs != 0 {
            self.release = "链路中断，归零确认未知";
        }
        self.pending_inputs = 0;
        self.command_serial = 0;
        self.connection_id.clear();
        self.granted.clear();
        self.game = None;
        self.round = None;
        self.robot = None;
        self.dart = None;
        self.dart_pending = None;
        self.dart_window = DartWindow::default();
        self.dart_hit = false;
        self.switched = false;
        self.recent.clear();
        self.longest_gap = Duration::ZERO;
    }
    pub(super) fn status(&mut self, now: Instant) -> ControlStatus {
        self.revision += 1;
        let hz = match (self.recent.front(), self.recent.back()) {
            (Some(start), Some(end)) if self.driving && end > start => {
                (self.recent.len() - 1) as f32 / elapsed(*end, *start).as_secs_f32()
            }
            _ => 0.,
        };
        ControlStatus {
            connection_id: self.connection_id.clone(),
            epoch: self.epoch,
            revision: self.revision,
            real: self.real,
            robot: self.id,
            dart_switch: self.can_switch(now),
            dart_pending: self.dart_pending.map(DartFeedback::description),
            dart_open_block: self.dart_open_block(now),
            stage: self.game.as_ref().map(|v| v.stage),
            remaining: self.game.as_ref().and_then(|v| v.remaining),
            armed: self.armed,
            keyboard: self.keyboard,
            driving: self.driving,
            arm_block: self.arm_block(now),
            drive_block: self.drive_block(now),
            reason: self.reason,
            release: self.release,
            frames: self.frames,
            input_acked: self.input_acked,
            pending_inputs: self.pending_inputs,
            hz,
            longest_gap_ms: self.longest_gap.as_secs_f32() * 1000.,
            last_keys: self.input.keys,
            buttons: self.input.buttons,
            commands: self.commands,
            command_serial: self.command_serial,
            map_cooldown_ms: self.cooldown(MAP, now).as_nanos().div_ceil(1_000_000) as u64,
            acknowledged: self.acknowledged,
            unconfirmed: self.unconfirmed,
            subscriptions: self.granted.len(),
            game_age_ms: self
                .game
                .as_ref()
                .map(|x| elapsed(now, x.at).as_millis() as u64),
            robot_age_ms: self
                .robot
                .as_ref()
                .map(|x| elapsed(now, x.at).as_millis() as u64),
            observed_id: self.robot.as_ref().map(|x| x.id),
        }
    }
    fn can_switch(&self, now: Instant) -> bool {
        self.id % 100 == 6
            && self.dart_hit
            && self.game.as_ref().is_some_and(|game| game.stage == 4)
            && self.block(now).is_none()
            && !self.switched
            && self.dart_pending.is_none()
            && self.dart.is_some_and(|(id, door, at)| {
                id == 1 && door == 2 && elapsed(now, at) < DART_TIMEOUT
            })
    }
    fn dart_open_block(&self, now: Instant) -> Option<&'static str> {
        if self.id % 100 != 6 {
            return None;
        }
        if let Some(block) = self.block(now) {
            return Some(block);
        }
        let game = self.game.as_ref()?;
        if game.stage != 4 {
            return Some("仅比赛阶段可以开门");
        }
        if let Some(wait) = self.dart_pending {
            return Some(wait.description());
        }
        let Some((_, door, _)) = self
            .dart
            .filter(|(_, _, at)| elapsed(now, *at) < DART_TIMEOUT)
        else {
            return Some("等待有效的飞镖目标与闸门回传");
        };
        if door != 0 {
            return Some("飞镖闸门尚未关闭");
        }
        self.dart_window.block(game.remaining, now)
    }
    pub(super) fn observe(&mut self, topic: &str, body: &[u8], now: Instant) {
        // Do not let a fresh packet silently bridge an expired safety deadline.
        self.watchdog(now);
        match topic {
            "GameStatus" => {
                let stage = self.game.as_ref().map(|g| g.stage);
                let status = control_wire::game_status(body);
                // Retain the last explicit round number across sparse or
                // malformed packets. Stage 4 can span a missed settlement.
                let changed_round = status
                    .as_ref()
                    .and_then(|g| g.round)
                    .is_some_and(|round| self.round.replace(round).is_some_and(|old| old != round));
                self.game = status.map(|g| Game {
                    stage: g.stage,
                    paused: g.paused,
                    remaining: g.remaining,
                    at: now,
                });
                let next = self.game.as_ref().map(|g| g.stage);
                if changed_round || stage != next {
                    self.dart = None;
                    self.dart_hit = false;
                    // A malformed GameStatus interrupts authorization but
                    // cannot by itself renew the round's two openings.
                    if changed_round || next.is_some_and(|stage| stage != 4) {
                        self.dart_pending = None;
                        self.dart_window = DartWindow::default();
                        self.switched = false;
                    }
                    // Arming during self-test/countdown is allowed, but never
                    // resumes a previous drive. No commands during either phase.
                    if changed_round {
                        self.robot = None;
                        self.disarm("比赛局号变化，请核对新局身份并重新接管");
                    } else if self.armed
                        && !matches!((stage, next), (Some(2), Some(3 | 4)) | (Some(3), Some(4)))
                    {
                        self.disarm("比赛阶段变化，请重新接管");
                    }
                }
            }
            "RobotStaticStatus" => {
                self.robot = control_wire::robot_status(body).map(|(id, can_drive)| Robot {
                    id,
                    can_drive,
                    at: now,
                })
            }
            "DartSelectTargetStatusSync" => {
                let previous = self.dart;
                self.dart =
                    control_wire::dart_status(body).map(|(target, open)| (target, open, now));
                if let Some((_, door, _)) = self.dart {
                    if self.game.as_ref().is_some_and(|game| game.stage == 4) {
                        self.dart_window.observe(door, now);
                    }
                }
                if let (Some(wait), Some((target, door, _))) = (self.dart_pending, self.dart) {
                    if wait.matches(target, door) {
                        self.dart_pending = None;
                    }
                }
                if !matches!(self.dart, Some((1, 2, _)))
                    || !matches!(previous,Some((1,2,at)) if elapsed(now,at)<DART_TIMEOUT)
                {
                    self.dart_hit = false;
                }
                if matches!(self.dart, Some((_, 0, _))) {
                    self.switched = false
                } else if matches!(self.dart, Some((2..=5, 2, _))) {
                    self.switched = true
                }
            }
            "Event"
                if matches!(self.dart,Some((1,2,at)) if elapsed(now,at)<DART_TIMEOUT)
                    && control_wire::own_outpost_hit(body, self.id) =>
            {
                self.dart_hit = true;
            }
            _ => return,
        }
        self.watchdog(now);
    }
    fn block(&self, now: Instant) -> Option<&'static str> {
        if self.connection_id.is_empty() {
            return Some("等待 MQTT 连接");
        }
        if !self.granted.contains("GameStatus") || !self.granted.contains("RobotStaticStatus") {
            return Some("等待比赛状态与身份订阅成功");
        }
        let Some(robot) = self.robot.as_ref() else {
            return Some("等待有效 RobotStaticStatus 身份");
        };
        if robot.id != self.id {
            return Some("机器人 ID 与连接身份不一致");
        }
        if elapsed(now, robot.at) >= ROBOT_TIMEOUT {
            return Some("机体身份已过期");
        }
        let Some(game) = self.game.as_ref() else {
            return Some("等待有效 GameStatus 比赛状态");
        };
        if elapsed(now, game.at) >= GAME_TIMEOUT {
            return Some("比赛状态已过期");
        }
        if game.paused {
            return Some("比赛已暂停");
        }
        match game.stage {
            1..=3 => None,
            4 if game.remaining.is_none() => Some("等待有效的本局比赛倒计时"),
            4 if game.remaining.is_some_and(|n| n <= 0) => Some("本局倒计时已结束"),
            4 => None,
            5 => Some("比赛结算中"),
            _ => Some("等待比赛准备阶段"),
        }
    }
    fn release_block(&self) -> Option<&'static str> {
        if self.release_pending {
            return Some("正在发送归零帧");
        }
        (!self.driving && self.pending_inputs != 0).then_some("等待键鼠归零确认")
    }
    fn arm_block(&self, now: Instant) -> Option<&'static str> {
        self.block(now).or_else(|| self.release_block())
    }
    fn drive_block(&self, now: Instant) -> Option<&'static str> {
        if let Some(reason) = self.arm_block(now) {
            return Some(reason);
        }
        if self.id % 100 == 7 {
            return Some("哨兵使用干预指令，不能直接接管键鼠");
        }
        if !self.robot.as_ref()?.can_drive {
            return Some("机体状态不完整、离线、未上场或已战亡");
        }
        match self.game.as_ref()? {
            Game { stage: 4, .. } => None,
            Game {
                stage: 1,
                remaining: Some(31..),
                ..
            } if self.id % 100 != 6 => None,
            Game { stage: 1, .. } => Some("准备阶段仅地面机体且剩余超过 30 秒可调试"),
            _ => Some("自检与倒计时期间禁止键鼠输入"),
        }
    }
    pub(super) fn watchdog(&mut self, now: Instant) {
        if !self.armed {
            return;
        }
        let reason = self
            .block(now)
            .or_else(|| self.driving.then(|| self.drive_block(now)).flatten())
            .or_else(|| {
                (self.driving
                    && self
                        .output_at
                        .is_none_or(|v| elapsed(now, v) >= INPUT_TIMEOUT))
                .then_some("原生键鼠发送间隔超时")
            })
            .or_else(|| {
                (self.driving
                    && self
                        .input_at
                        .is_none_or(|v| elapsed(now, v) >= INPUT_TIMEOUT))
                .then_some("键鼠心跳超时")
            })
            .or_else(|| {
                self.ui
                    .is_none_or(|v| elapsed(now, v) >= UI_TIMEOUT)
                    .then_some("操作台心跳超时")
            });
        if let Some(reason) = reason {
            self.disarm(reason);
        }
    }
    pub(super) fn disarm(&mut self, reason: &'static str) {
        if self.driving {
            self.stop(reason)
        }
        self.armed = false;
        self.keyboard = false;
        self.ui = None;
        self.reason = reason;
        self.rotate();
    }
    fn stop(&mut self, reason: &'static str) {
        if self.driving {
            self.driving = false;
            self.release_pending = true;
            self.release = "正在归零";
        }
        self.input = Input::default();
        self.input_at = None;
        self.output_at = None;
        self.reason = reason;
        self.rotate();
    }
    fn require_epoch(&self, epoch: u32) -> Result<(), String> {
        if self.epoch != epoch {
            if !self.armed {
                return Err(format!("{}，旧操作已失效", self.reason));
            }
            return Err("授权已更新，旧操作已失效".into());
        }
        Ok(())
    }
    // Reject an old epoch before evaluating its IPC timestamp. A stale action
    // must not revoke a later authorization on the same TCP connection.
    pub(super) fn preflight(&self, action: &Action) -> Result<(), String> {
        match action {
            Action::Disarm | Action::Status { .. } => Ok(()),
            Action::Arm { epoch, .. }
            | Action::Start { epoch }
            | Action::Stop { epoch }
            | Action::Input { epoch, .. }
            | Action::Command { epoch, .. } => self.require_epoch(*epoch),
        }
    }
    pub(super) fn apply(
        &mut self,
        action: Action,
        now: Instant,
        age: Duration,
    ) -> Result<(), String> {
        self.watchdog(now);
        let sampled_at = now.checked_sub(age).ok_or("操作时间戳无效")?;
        match action {
            Action::Status { epoch } => {
                if self.armed && epoch == Some(self.epoch) {
                    self.ui = self.ui.max(Some(sampled_at));
                }
            }
            Action::Disarm => self.disarm("已解除接管"),
            Action::Arm {
                epoch,
                robot,
                real,
                keyboard,
            } => {
                self.require_epoch(epoch)?;
                if let Some(reason) = self.arm_block(now) {
                    return Err(reason.into());
                }
                if self.armed || self.real != real || self.id != robot {
                    return Err("请重新核对连接、阵营和机体".into());
                }
                if keyboard && self.id % 100 == 7 {
                    return Err("哨兵不能选择键鼠接管".into());
                }
                self.armed = true;
                self.keyboard = keyboard;
                self.ui = Some(sampled_at);
                self.reason = if keyboard {
                    "已授权，等待手动启动键鼠"
                } else {
                    "已授权比赛指令，键鼠关闭"
                };
                self.rotate();
            }
            Action::Start { epoch } => {
                self.require_epoch(epoch)?;
                if !self.armed || !self.keyboard || self.driving {
                    return Err("请先授权自定义终端键鼠来源".into());
                }
                if let Some(reason) = self.drive_block(now) {
                    return Err(reason.into());
                }
                self.rotate();
                self.driving = true;
                self.first_frame = true;
                self.input = Input::default();
                self.input_at = Some(sampled_at);
                self.output_at = Some(now);
                self.ui = Some(sampled_at);
                self.recent.clear();
                self.longest_gap = Duration::ZERO;
                self.reason = "正在发送键鼠";
                self.release = "采集中";
            }
            Action::Stop { epoch } => {
                self.require_epoch(epoch)?;
                self.stop("键鼠已停止");
            }
            Action::Input {
                epoch,
                serial,
                motion,
                keys,
                buttons,
            } => {
                self.require_epoch(epoch)?;
                if !self.driving || !self.armed {
                    return Err("键鼠未接管".into());
                }
                if buttons > 7 || serial <= self.input.serial {
                    self.disarm("键鼠帧重复、乱序或无效");
                    return Err(self.reason.into());
                }
                for (axis, delta) in self.input.motion.iter_mut().zip(motion) {
                    *axis = axis.saturating_add(delta);
                }
                self.input.keys = keys;
                self.input.serial = serial;
                self.input.buttons = buttons;
                self.input_at = Some(sampled_at);
            }
            Action::Command { .. } => return Err("请走确认指令通道".into()),
        }
        Ok(())
    }

    pub(super) fn check_command(
        &mut self,
        epoch: u32,
        serial: u32,
        topic: &str,
        body: &[u8],
        expected_dart_target: Option<u32>,
        now: Instant,
    ) -> Result<(), String> {
        self.watchdog(now);
        self.require_epoch(epoch)?;
        if !self.armed || self.driving || self.release_block().is_some() {
            return Err("请接管比赛指令并先停止键鼠".into());
        }
        if serial <= self.command_serial {
            return Err("比赛指令序号重复或乱序".into());
        }
        // Consume before validating the individual command so an older IPC
        // request cannot overtake a newer one even if the latter is rejected.
        self.command_serial = serial;
        if topic == KEY {
            return Err("键鼠必须由专用采集通道发送".into());
        }
        if body.len() > 128 || topic.len() > 48 {
            return Err("指令超长".into());
        }
        control_wire::validate_role(topic, body, self.id)?;
        let stage = self.game.as_ref().map(|game| game.stage);
        let performance = topic == "RobotPerformanceSelectionCommand";
        if (performance && stage != Some(1)) || (!performance && stage != Some(4)) {
            return Err("比赛阶段与指令不符".into());
        }
        if topic == "CustomControl" && !self.robot.as_ref().is_some_and(|r| r.can_drive) {
            return Err("机体未就绪，不能发送自定义数据".into());
        }
        if topic == "SentryCtrlCommand" && !self.granted.contains("SentryCtrlResult") {
            return Err("哨兵回执订阅尚未成功".into());
        }
        if topic == "DartCommand" {
            match control_wire::dart_command(body) {
                // A close-only operation remains possible when feedback goes stale.
                Some((None, Some(false), false)) => {}
                Some((None, Some(true), false)) => {
                    if let Some(reason) = self.dart_open_block(now) {
                        return Err(reason.into());
                    }
                    // A standalone "open" names no target on the official
                    // wire. Recheck the operator's reviewed target under
                    // the same lock as the send, after validating freshness.
                    let Some(expected @ 1..=5) = expected_dart_target else {
                        return Err("请先核对飞镖开门目标".into());
                    };
                    if !matches!(self.dart, Some((target, 0, _)) if target == expected) {
                        return Err("飞镖目标已变化，请重新核对后开门".into());
                    }
                }
                command => {
                    if let Some(wait) = self.dart_pending {
                        return Err(wait.description().into());
                    }
                    let (target, door, _) = self
                        .dart
                        .filter(|(_, _, at)| elapsed(now, *at) < DART_TIMEOUT)
                        .ok_or("需要当前局有效的飞镖目标和闸门回传")?;
                    match command {
                        Some((Some(_), None, false)) if door == 0 => {}
                        Some((Some(2..=5), None, false)) if self.can_switch(now) => {}
                        Some((Some(id), None, true)) if target == id && door == 2 => {}
                        _ => return Err("飞镖目标或闸门状态与操作不匹配".into()),
                    }
                }
            }
        }
        if !self.cooldown(topic, now).is_zero() {
            return Err("操作过快，请稍后重试".into());
        }
        Ok(())
    }
    fn cooldown(&self, topic: &str, now: Instant) -> Duration {
        let limit = match topic {
            MAP => Duration::from_secs(3),
            "CustomControl" => TICK,
            _ => Duration::from_millis(100),
        };
        self.sent
            .get(topic)
            .map_or(Duration::ZERO, |at| limit.saturating_sub(elapsed(now, *at)))
    }
    pub(super) fn submitted(&mut self, topic: &str, body: &[u8], now: Instant) {
        if topic == "DartCommand" {
            let command = control_wire::dart_command(body);
            if self.can_switch(now) && matches!(command, Some((Some(2..=5), None, false))) {
                self.switched = true;
            }
            self.dart_hit = false;
            self.dart_pending = Some(match (command, self.dart) {
                (Some((Some(id), None, false)), _) => DartFeedback::Target(id),
                (Some((None, Some(true), false)), Some((id, _, _))) => DartFeedback::Open(id),
                (Some((None, Some(false), false)), _) => DartFeedback::Closed,
                _ => DartFeedback::AfterLaunch,
            });
        }
        self.sent.insert(topic.into(), now);
        self.commands += 1;
    }
    pub(super) fn next_in(&self, now: Instant) -> Option<Duration> {
        (self.driving || self.release_pending).then(|| {
            self.previous
                .map_or(Duration::ZERO, |at| TICK.saturating_sub(elapsed(now, at)))
        })
    }
    pub(super) fn packet(&self) -> Vec<u8> {
        if self.release_pending || self.first_frame {
            control_wire::neutral()
        } else {
            control_wire::encode_keyboard(self.input.motion, self.input.keys, self.input.buttons)
        }
    }
    pub(super) fn written(&mut self, now: Instant) {
        self.frames += 1;
        self.pending_inputs += 1;
        self.previous = Some(now);
        if self.release_pending {
            self.release = "归零已发送，等待代理确认";
            self.release_pending = false;
            return;
        }
        self.output_at = Some(now);
        if !self.first_frame {
            self.input.motion = [0; 3]
        }
        self.first_frame = false;
        if let Some(last) = self.recent.back() {
            self.longest_gap = self.longest_gap.max(elapsed(now, *last));
        }
        self.recent.push_back(now);
        while self
            .recent
            .front()
            .is_some_and(|v| elapsed(now, *v) > Duration::from_secs(1))
        {
            self.recent.pop_front();
        }
    }
    pub(super) fn input_ack(&mut self) {
        self.pending_inputs -= 1;
        self.input_acked += 1;
        if !self.driving && !self.release_pending && self.pending_inputs == 0 {
            self.release = "归零帧已获代理确认";
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn drive(now: Instant) -> Gate {
        let mut gate = Gate::new(false, 3);
        gate.connect("test".into());
        gate.granted
            .extend(["GameStatus".into(), "RobotStaticStatus".into()]);
        gate.observe("GameStatus", &[40, 4, 48, 120], now);
        gate.observe("RobotStaticStatus", &[8, 1, 16, 0, 24, 1, 32, 3], now);
        gate.apply(
            Action::Arm {
                epoch: gate.epoch,
                robot: 3,
                real: false,
                keyboard: true,
            },
            now,
            Duration::ZERO,
        )
        .unwrap();
        gate.apply(Action::Start { epoch: gate.epoch }, now, Duration::ZERO)
            .unwrap();
        gate.written(now);
        gate.input_ack();
        gate
    }

    fn sample(gate: &mut Gate, now: Instant, millis: u64) {
        gate.apply(
            Action::Input {
                epoch: gate.epoch,
                serial: 1,
                motion: [2, -3, 4],
                keys: 0xffff,
                buttons: 7,
            },
            now,
            Duration::from_millis(millis),
        )
        .unwrap();
    }

    #[test]
    fn ipc_age_consumes_the_same_deadline_as_the_native_input_watchdog() {
        let start = Instant::now();
        let mut gate = drive(start);
        sample(&mut gate, start + Duration::from_millis(85), 80);
        gate.written(start + Duration::from_millis(85));
        gate.input_ack();
        gate.watchdog(start + Duration::from_millis(124));
        assert!(gate.armed && gate.driving);
        gate.watchdog(start + Duration::from_millis(125));
        assert!(!gate.armed && !gate.driving && gate.release_pending);
        assert_eq!(gate.reason, "键鼠心跳超时");
        assert_eq!(gate.packet(), control_wire::neutral());
    }

    #[test]
    fn a_fresh_ipc_input_cannot_bridge_a_stalled_native_output_clock() {
        let start = Instant::now();
        let mut gate = drive(start);
        sample(&mut gate, start + Duration::from_millis(119), 0);
        assert!(gate.driving);
        gate.watchdog(start + INPUT_TIMEOUT);
        assert!(!gate.armed && !gate.driving && gate.release_pending);
        assert_eq!(gate.reason, "原生键鼠发送间隔超时");
        assert_eq!(gate.packet(), control_wire::neutral());
    }

    #[test]
    fn dart_openings_accumulate_and_cooldown_starts_at_first_observed_close() {
        let first = Instant::now();
        let mut window = DartWindow::default();
        assert!(window.block(None, first).is_some());
        assert!(window.block(Some(390), first).is_some());
        assert!(window.block(Some(389), first).is_none());
        assert!(window.block(Some(150), first).is_none());
        for state in [1, 1, 2, 2] {
            window.observe(state, first);
        }
        assert_eq!(window.openings, 1);
        let close = first + Duration::from_secs(8);
        window.observe(0, close);
        window.observe(0, close + Duration::from_secs(10));
        let ready = close + DART_COOLDOWN;
        assert!(window
            .block(Some(179), ready - Duration::from_nanos(1))
            .is_some());
        assert!(window.block(Some(180), ready).is_some());
        assert!(window.block(Some(179), ready).is_none());
        window.observe(2, ready);
        window.observe(0, ready + Duration::from_secs(1));
        assert_eq!(window.openings, 2);
        assert!(window
            .block(Some(30), ready + Duration::from_secs(45))
            .is_some());
    }

    #[test]
    fn a_matching_reviewed_target_does_not_refresh_stale_dart_feedback() {
        let then = Instant::now();
        let now = then + DART_TIMEOUT;
        let mut gate = Gate::new(true, 6);
        gate.connect("test".into());
        gate.granted.extend([
            "GameStatus".into(),
            "RobotStaticStatus".into(),
            "DartSelectTargetStatusSync".into(),
        ]);
        gate.observe("GameStatus", &[40, 4, 48, 100], then);
        gate.observe("DartSelectTargetStatusSync", &[8, 5, 16, 0], then);
        gate.observe("GameStatus", &[40, 4, 48, 98], now);
        gate.observe("RobotStaticStatus", &[32, 6], now);
        gate.apply(
            Action::Arm {
                epoch: gate.epoch,
                robot: 6,
                real: true,
                keyboard: false,
            },
            now,
            Duration::ZERO,
        )
        .unwrap();
        let err = gate
            .check_command(gate.epoch, 1, "DartCommand", &[16, 1], Some(5), now)
            .unwrap_err();
        assert!(err.contains("回传"));
        gate.check_command(gate.epoch, 2, "DartCommand", &[16, 0], None, now)
            .unwrap();
    }

    #[test]
    fn self_test_and_bad_telemetry_cannot_consume_or_refill_match_openings() {
        let now = Instant::now();
        let mut gate = Gate::new(false, 106);
        let sync = "DartSelectTargetStatusSync";
        gate.observe("GameStatus", &[40, 2], now);
        gate.observe(sync, &[8, 1, 16, 2], now);
        gate.observe(sync, &[8, 1, 16, 0], now);
        gate.observe("GameStatus", &[40, 4, 48, 120], now);
        assert_eq!(gate.dart_window.openings, 0);
        gate.observe(sync, &[8, 1, 16, 2], now);
        gate.observe(sync, &[8, 2, 16, 3], now);
        gate.observe("GameStatus", &[], now);
        gate.observe("GameStatus", &[40, 4, 48, 119], now);
        gate.observe(sync, &[8, 1, 16, 2], now);
        assert_eq!(gate.dart_window.openings, 1);
        gate.observe("GameStatus", &[40, 5], now);
        assert_eq!(gate.dart_window.openings, 0);
    }

    #[test]
    fn active_heartbeats_and_input_require_focus_but_passive_status_and_stops_do_not() {
        let needs_focus = |action| {
            ControlRequest {
                connection_id: String::from("test"),
                sent_at: 0,
                action,
            }
            .requires_focus()
        };
        assert!(needs_focus(Action::Status { epoch: Some(5) }));
        assert!(needs_focus(Action::Input {
            epoch: 5,
            serial: 1,
            motion: [0; 3],
            keys: 0,
            buttons: 0
        }));
        assert!(!needs_focus(Action::Status { epoch: None }));
        assert!(!needs_focus(Action::Stop { epoch: 5 }));
        assert!(!needs_focus(Action::Disarm));
    }

    #[test]
    fn map_cooldown_is_rounded_up_and_independent_of_the_current_authorization() {
        let mut gate = Gate::new(false, 3);
        let sent = Instant::now();
        gate.connect("first".into());
        assert_eq!(gate.status(sent).map_cooldown_ms, 0);
        gate.submitted(MAP, &[], sent);
        assert_eq!(gate.status(sent).map_cooldown_ms, 3000);
        gate.disarm("test");
        assert_eq!(
            gate.status(sent + Duration::from_millis(250))
                .map_cooldown_ms,
            2750
        );
        gate.connect("second".into());
        let ready = sent + Duration::from_secs(3);
        assert_eq!(
            gate.status(ready - Duration::from_nanos(1)).map_cooldown_ms,
            1
        );
        assert_eq!(gate.status(ready).map_cooldown_ms, 0);
    }

    #[test]
    fn all_triggered_topics_enforce_their_own_minimum_interval() {
        let sent = Instant::now();
        let trigger = Duration::from_millis(100);
        let map = [8, 0, 18, 7, 3, 0, 0, 0, 0, 0, 0, 24, 1, 32, 103, 48, 2];
        for (topic, body, robot, stage, interval) in [
            ("CustomControl", &[10, 1, 42][..], 3, 4, TICK),
            ("MapClickCmd", &map, 3, 4, Duration::from_secs(3)),
            ("AssemblyCommand", &[8, 1, 16, 1], 1, 4, trigger),
            ("RobotPerformanceSelectionCommand", &[8, 1], 3, 1, trigger),
            ("CommonCommand", &[8, 3], 3, 4, trigger),
            ("RuneActivateCommand", &[8, 1], 4, 4, trigger),
            ("DartCommand", &[16, 0], 6, 4, trigger),
            ("SentryCtrlCommand", &[8, 8], 6, 4, trigger),
        ] {
            let early = sent + interval - Duration::from_nanos(1);
            let robot_id = u16::from(robot);
            let mut gate = Gate::new(false, robot_id);
            gate.connect("test".into());
            gate.granted.extend([
                "GameStatus".into(),
                "RobotStaticStatus".into(),
                "SentryCtrlResult".into(),
            ]);
            gate.observe("GameStatus", &[40, stage, 48, 99], early);
            gate.observe("RobotStaticStatus", &[8, 1, 16, 0, 24, 1, 32, robot], early);
            gate.apply(
                Action::Arm {
                    epoch: gate.epoch,
                    robot: robot_id,
                    real: false,
                    keyboard: false,
                },
                early,
                Duration::ZERO,
            )
            .unwrap();
            gate.sent.insert(topic.to_owned(), sent);
            let err = gate
                .check_command(gate.epoch, 1, topic, body, None, early)
                .unwrap_err();
            assert!(err.contains("过快"), "{topic} {err}");
            gate.check_command(gate.epoch, 2, topic, body, None, sent + interval)
                .unwrap();
        }
    }
}
