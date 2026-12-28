//! Exercise the production MQTT link, gate, writer and IPC shapes through a separate
//! loopback TCP peer. The peer never calls the production packet or gate helpers.
use super::{
    timestamp, ConnectionProfile, ControlHandle, ControlRequest, InboundMessage, MqttConfig,
    MqttRuntime,
};
use bytes::BytesMut;
use rumqttc::{
    mqttbytes::v4, ConnAck, ConnectReturnCode, Packet, PubAck, Publish, QoS, SubAck,
    SubscribeReasonCode,
};
use serde_json::{json, Value};
use std::collections::BTreeSet;
use std::future::Future;
use std::io::ErrorKind;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::mpsc;
use tokio::task::JoinHandle;

const DOWNLINKS: [&str; 23] = [
    "GameStatus",
    "GlobalUnitStatus",
    "GlobalLogisticsStatus",
    "GlobalSpecialMechanism",
    "Event",
    "RobotInjuryStat",
    "RobotRespawnStatus",
    "RobotStaticStatus",
    "RobotDynamicStatus",
    "RobotModuleStatus",
    "RobotPosition",
    "Buff",
    "PenaltyInfo",
    "RobotPathPlanInfo",
    "MapClickInfo",
    "RadarInfoToClient",
    "CustomByteBlock",
    "TechCoreMotionStateSync",
    "RobotPerformanceSelectionSync",
    "RuneStatusSync",
    "SentryStatusSync",
    "DartSelectTargetStatusSync",
    "SentryCtrlResult",
];
const GAME: &[u8] = &[8, 1, 40, 4, 48, 164, 3, 64, 0]; // Round 1, playing, 420 s, not paused.
const KEY: &str = "KeyboardMouseControl";
const ZERO: &[u8] = &[8, 0, 16, 0, 24, 0, 32, 0, 40, 0, 48, 0, 56, 0];
const HELD: &[u8] = &[8, 0, 16, 0, 24, 0, 32, 1, 40, 0, 48, 129, 128, 2, 56, 1];
const MOVE: &[u8] = &[
    8, 7, 16, 254, 255, 255, 255, 255, 255, 255, 255, 255, 1, 24, 5, 32, 1, 40, 0, 48, 129, 128, 2,
    56, 1,
];

async fn bounded<T>(future: impl Future<Output = T>) -> T {
    tokio::time::timeout(Duration::from_secs(6), future)
        .await
        .expect("timed out waiting for the loopback protocol")
}

struct Broker {
    socket: TcpStream,
    pending: BytesMut,
    outbound_ids: BTreeSet<u16>,
}

impl Broker {
    async fn send(&mut self, data: &[u8]) {
        bounded(self.socket.write_all(data)).await.unwrap();
    }

    async fn read(&mut self) -> Option<Packet> {
        bounded(async {
            loop {
                match v4::read(&mut self.pending, 4096) {
                    Ok(Packet::PingReq) => self.send(&[0xd0, 0]).await,
                    Ok(Packet::Publish(p)) => {
                        assert_eq!(p.qos, QoS::AtLeastOnce);
                        assert!(!p.dup && !p.retain && p.pkid > 23);
                        assert!(
                            self.outbound_ids.insert(p.pkid),
                            "reused outgoing packet ID"
                        );
                        return Some(Packet::Publish(p));
                    }
                    Ok(other) => return Some(other),
                    Err(rumqttc::Error::InsufficientBytes(_)) => {
                        match self.socket.read_buf(&mut self.pending).await {
                            Ok(0) => {
                                assert!(self.pending.is_empty(), "incomplete MQTT packet on close");
                                return None;
                            }
                            Ok(_) => {}
                            Err(e)
                                if matches!(
                                    e.kind(),
                                    ErrorKind::ConnectionReset | ErrorKind::ConnectionAborted
                                ) =>
                            {
                                assert!(self.pending.is_empty(), "incomplete MQTT packet on reset");
                                return None;
                            }
                            Err(e) => panic!("loopback read failed: {e}"),
                        }
                    }
                    Err(error) => panic!("invalid MQTT from the terminal: {error:?}"),
                }
            }
        })
        .await
    }

    async fn packet(&mut self) -> Packet {
        self.read().await.expect("unexpected socket close")
    }

    async fn hello(&mut self, robot: u8, denied: &[&str]) {
        let Packet::Connect(hello) = self.packet().await else {
            panic!("expected CONNECT")
        };
        assert_eq!(hello.client_id, robot.to_string());
        assert!(hello.clean_session && hello.login.is_none() && hello.last_will.is_none());
        let mut bytes = BytesMut::new();
        ConnAck::new(ConnectReturnCode::Success, false)
            .write(&mut bytes)
            .unwrap();
        // A TCP read need not coincide with one MQTT packet.
        self.send(&bytes[..1]).await;
        self.send(&bytes[1..]).await;
        let mut expected = BTreeSet::from(DOWNLINKS);
        let mut identifiers = BTreeSet::new();
        let mut responses = vec![];
        for _ in DOWNLINKS {
            let Packet::Subscribe(s) = self.packet().await else {
                panic!("expected only SUBSCRIBE")
            };
            assert!(s.pkid != 0 && identifiers.insert(s.pkid));
            assert_eq!(s.filters.len(), 1);
            let name = s.filters[0].path.as_str();
            assert!(expected.remove(name), "unexpected or repeated topic {name}");
            assert_eq!(s.filters[0].qos, QoS::AtLeastOnce);
            let reply = if denied.contains(&name) {
                SubscribeReasonCode::Failure
            } else if name == "RobotStaticStatus" {
                SubscribeReasonCode::Success(QoS::AtMostOnce)
            } else {
                SubscribeReasonCode::Success(QoS::AtLeastOnce)
            };
            responses.push(SubAck::new(s.pkid, vec![reply]));
        }
        bytes.clear();
        for reply in responses.into_iter().rev() {
            reply.write(&mut bytes).unwrap();
        }
        self.send(&bytes).await;
    }

    async fn publish(&mut self, packet: Publish) {
        let mut bytes = BytesMut::new();
        packet.write(&mut bytes).unwrap();
        self.send(&bytes).await;
    }

    async fn ack(&mut self, id: u16) {
        let mut bytes = BytesMut::new();
        PubAck::new(id).write(&mut bytes).unwrap();
        self.send(&bytes).await;
    }

    async fn command(&mut self, topic: &str, expected: &[u8]) -> u16 {
        let Packet::Publish(p) = self.packet().await else {
            panic!("expected command PUBLISH")
        };
        assert_eq!(p.topic, topic);
        assert_eq!(p.payload.as_ref(), expected);
        assert_eq!(p.qos, QoS::AtLeastOnce);
        assert!(!p.dup && !p.retain && p.pkid != 0);
        p.pkid
    }

    // The input clock may have already written another frame of the last held
    // state. Reject any other intervening payload, including repeated deltas.
    async fn keyboard(&mut self, target: &[u8], previous: &[u8]) {
        bounded(async {
            loop {
                let Packet::Publish(p) = self.packet().await else {
                    panic!("expected keyboard PUBLISH")
                };
                assert_eq!(p.topic, KEY);
                self.ack(p.pkid).await;
                if p.payload.as_ref() == target {
                    return;
                }
                assert_eq!(
                    p.payload.as_ref(),
                    previous,
                    "unexpected intermediate keyboard state"
                );
            }
        })
        .await;
    }
}

struct Terminal {
    runtime: MqttRuntime,
    listener: TcpListener,
    input: mpsc::Receiver<InboundMessage>,
    robot: u8,
}

impl Terminal {
    async fn new(robot: u8) -> Self {
        let listener = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let (tx, input) = mpsc::channel(64);
        let mut runtime = MqttRuntime::new(tx);
        runtime
            .connect(MqttConfig {
                profile: ConnectionProfile::Rehearsal,
                broker_host: "127.0.0.1".into(),
                broker_port: listener.local_addr().unwrap().port(),
                client_id: robot.to_string(),
                ..MqttConfig::default()
            })
            .await
            .unwrap();
        assert!(runtime.subscribe("#").await.is_err());
        assert!(runtime.subscribe(KEY).await.is_err());
        for topic in DOWNLINKS.into_iter().rev() {
            runtime.subscribe(topic).await.unwrap();
        }
        runtime.subscribe("GameStatus").await.unwrap();
        Self {
            runtime,
            listener,
            input,
            robot,
        }
    }

    async fn accept(&mut self, denied: &[&str]) -> (Broker, Panel) {
        let (socket, remote) = bounded(self.listener.accept()).await.unwrap();
        assert!(remote.ip().is_loopback());
        socket.set_nodelay(true).unwrap();
        let mut broker = Broker {
            socket,
            pending: BytesMut::new(),
            outbound_ids: BTreeSet::new(),
        };
        broker.hello(self.robot, denied).await;
        let state = self.runtime.get_state().await;
        assert!(state.connected && matches!(state.profile, ConnectionProfile::Rehearsal));
        let panel = Panel {
            connection: state.connection_id.unwrap(),
            handle: self.runtime.control().unwrap(),
            robot: self.robot,
            serial: Arc::new(AtomicU32::new(0)),
        };
        self.barrier(&mut broker).await;
        let status = panel.status().await;
        assert_eq!(status["subscriptions"], DOWNLINKS.len() - denied.len());
        assert_eq!(status["robot"], self.robot);
        assert_eq!(status["real"], false);
        assert_eq!(status["armed"], false);
        assert_eq!(status["driving"], false);
        assert!(status["armBlock"].is_string());
        (broker, panel)
    }

    async fn received(&mut self, topic: &str, bytes: &[u8]) {
        let data = bounded(self.input.recv()).await.unwrap();
        assert_eq!(data.topic, topic);
        assert_eq!(data.payload, bytes);
        assert_eq!(
            Some(data.connection_id),
            self.runtime.get_state().await.connection_id
        );
    }

    async fn down(&mut self, broker: &mut Broker, topic: &str, bytes: &[u8]) {
        broker
            .publish(Publish::new(topic, QoS::AtMostOnce, bytes))
            .await;
        self.received(topic, bytes).await;
    }

    // Require the next packet on the client stream to be this PUBACK and the
    // next inbound event to be its payload. This catches replay without sleeps.
    async fn barrier(&mut self, broker: &mut Broker) {
        let mut packet = Publish::new("Event", QoS::AtLeastOnce, [8, 11]);
        packet.pkid = 900;
        broker.publish(packet).await;
        assert_eq!(broker.packet().await, Packet::PubAck(PubAck::new(900)));
        self.received("Event", &[8, 11]).await;
    }

    async fn live(&mut self, broker: &mut Broker) {
        self.down(broker, "GameStatus", GAME).await;
        self.down(
            broker,
            "RobotStaticStatus",
            &[8, 1, 16, 0, 24, 1, 32, self.robot],
        )
        .await;
    }
}

#[derive(Clone)]
struct Panel {
    connection: String,
    handle: ControlHandle,
    robot: u8,
    serial: Arc<AtomicU32>,
}

impl Panel {
    async fn request(&self, action: Value) -> Result<Value, String> {
        let request: ControlRequest = serde_json::from_value(json!({
            "connectionId": self.connection, "sentAt": timestamp(), "action": action
        }))
        .unwrap();
        Ok(serde_json::to_value(bounded(self.handle.request(request)).await?).unwrap())
    }

    async fn status(&self) -> Value {
        self.request(json!({"op": "status"})).await.unwrap()
    }

    async fn arm(&self, keyboard: bool) -> Result<u64, String> {
        let epoch = self.status().await["epoch"].clone();
        let state = self.request(json!({
            "op": "arm", "robot": self.robot, "real": false, "keyboard": keyboard, "epoch": epoch
        })).await?;
        assert_eq!(state["armed"], true);
        Ok(state["epoch"].as_u64().unwrap())
    }

    fn command(
        &self,
        epoch: u64,
        topic: &str,
        payload: &[u8],
    ) -> JoinHandle<Result<Value, String>> {
        let panel = self.clone();
        let serial = self.serial.fetch_add(1, Ordering::Relaxed) + 1;
        let action = json!({"op": "command", "epoch": epoch, "serial":serial, "topic": topic, "payload": payload});
        tokio::spawn(async move { panel.request(action).await })
    }

    fn open_dart(&self, epoch: u64, expected_target: u32) -> JoinHandle<Result<Value, String>> {
        let panel = self.clone();
        let serial = self.serial.fetch_add(1, Ordering::Relaxed) + 1;
        let action = json!({
            "op": "command", "epoch": epoch, "serial": serial,
            "topic": "DartCommand", "payload": [16, 1], "expectedDartTarget": expected_target
        });
        tokio::spawn(async move { panel.request(action).await })
    }

    async fn confirmed(
        &self,
        broker: &mut Broker,
        epoch: u64,
        topic: &str,
        payload: &[u8],
    ) -> Value {
        let sent = self.command(epoch, topic, payload);
        let id = broker.command(topic, payload).await;
        broker.ack(id).await;
        sent.await.unwrap().unwrap()
    }

    async fn drive(&self, broker: &mut Broker) -> u64 {
        let armed = self.arm(true).await.unwrap();
        let driving = self
            .request(json!({"op":"start", "epoch": armed}))
            .await
            .unwrap();
        let epoch = driving["epoch"].as_u64().unwrap();
        self.request(json!({
            "op": "input", "epoch": epoch, "serial": 1, "motion": [7,-2,5], "keys": 32769, "buttons": 5
        })).await.unwrap();
        broker.keyboard(ZERO, ZERO).await;
        broker.keyboard(MOVE, ZERO).await;
        epoch
    }
}

#[tokio::test]
async fn retained_duplicate_unsubscribed_and_wrong_identity_cannot_authorize_commands() {
    let mut terminal = Terminal::new(103).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    assert!(panel.arm(true).await.is_err());
    assert!(terminal.runtime.publish(KEY, ZERO.to_vec()).await.is_err());
    for (id, topic, body) in [
        (101, "GameStatus", GAME),
        (102, "RobotStaticStatus", &[32, 103]),
        (103, "UnknownTopic", &[8, 1]),
    ] {
        let mut p = Publish::new(topic, QoS::AtLeastOnce, body);
        p.pkid = id;
        p.retain = id == 101;
        p.dup = id == 102;
        broker.publish(p).await;
        assert_eq!(broker.packet().await, Packet::PubAck(PubAck::new(id)));
    }
    terminal.barrier(&mut broker).await;
    assert_eq!(terminal.runtime.get_state().await.dropped_inbound, 3);
    let state = panel.status().await;
    assert!(state["observedId"].is_null() && state["stage"].is_null());
    terminal.down(&mut broker, "GameStatus", GAME).await;
    terminal
        .down(&mut broker, "RobotStaticStatus", &[32, 3])
        .await;
    assert!(panel.arm(true).await.is_err());
    terminal
        .down(&mut broker, "RobotStaticStatus", &[32, 103])
        .await;
    let epoch = panel.arm(false).await.unwrap();
    assert!(panel
        .request(json!({"op":"start","epoch":epoch}))
        .await
        .is_err());
    for (topic, payload) in [
        (KEY, ZERO),
        ("CustomControl", &[10, 0]),
        ("AssemblyCommand", &[8, 2]),
        ("GameStatus", GAME),
        ("RobotPerformanceSelectionCommand", &[8, 1]),
    ] {
        assert!(panel.command(epoch, topic, payload).await.unwrap().is_err());
    }
    terminal.barrier(&mut broker).await;
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 64, 1])
        .await;
    assert_eq!(panel.status().await["armed"], false);
    terminal.down(&mut broker, "GameStatus", GAME).await;
    assert!(panel
        .command(epoch, "CommonCommand", &[8, 3])
        .await
        .unwrap()
        .is_err());
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn rejected_required_subscription_blocks_even_when_broker_sends_that_topic() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&["GameStatus"]).await;
    broker
        .publish(Publish::new("GameStatus", QoS::AtMostOnce, GAME))
        .await;
    terminal
        .down(&mut broker, "RobotStaticStatus", &[32, 3])
        .await;
    assert!(panel.status().await["stage"].is_null());
    assert!(panel.arm(true).await.is_err());
    let state = terminal.runtime.get_state().await;
    assert_eq!(state.dropped_inbound, 1);
    assert!(state.last_error.unwrap().contains("GameStatus"));
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn sentry_requires_its_result_subscription_without_silencing_other_roles() {
    let mut terminal = Terminal::new(106).await;
    let (mut broker, panel) = terminal.accept(&["SentryCtrlResult"]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.arm(false).await.unwrap();
    assert!(panel
        .command(epoch, "SentryCtrlCommand", &[8, 8])
        .await
        .unwrap()
        .is_err());
    let close = panel.command(epoch, "DartCommand", &[16, 0]);
    let id = broker.command("DartCommand", &[16, 0]).await;
    broker.ack(id).await;
    assert_eq!(close.await.unwrap().unwrap()["acknowledged"], 1);
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn qos_one_completion_requires_the_matching_ack_and_reconnect_does_not_retry() {
    let mut terminal = Terminal::new(103).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.arm(false).await.unwrap();
    let supply = panel.command(epoch, "CommonCommand", &[8, 1, 16, 10]);
    let id = broker.command("CommonCommand", &[8, 1, 16, 10]).await;
    broker.ack(id.wrapping_add(1)).await;
    terminal.barrier(&mut broker).await;
    assert_eq!(panel.status().await["acknowledged"], 0);
    assert!(!supply.is_finished());
    broker.ack(id).await;
    let result = supply.await.unwrap().unwrap();
    assert_eq!(result["commands"], 1);
    assert_eq!(result["acknowledged"], 1);

    let unconfirmed = panel.command(epoch, "CustomControl", &[10, 2, 42, 0]);
    let pending = broker.command("CustomControl", &[10, 2, 42, 0]).await;
    assert_ne!(pending, id);
    drop(broker);
    assert!(unconfirmed.await.unwrap().is_err());
    let (mut fresh, current) = terminal.accept(&[]).await;
    assert_ne!(panel.connection, current.connection);
    assert_eq!(terminal.runtime.get_state().await.reconnect_count, 1);
    assert!(panel.request(json!({"op":"status"})).await.is_err());
    assert_eq!(current.status().await["unconfirmed"], 1);
    terminal.live(&mut fresh).await;
    assert!(current
        .command(epoch, "RuneActivateCommand", &[8, 1])
        .await
        .unwrap()
        .is_err());
    let next = current.arm(false).await.unwrap();
    assert_ne!(next, epoch);
    assert!(current
        .command(epoch, "RuneActivateCommand", &[8, 1])
        .await
        .unwrap()
        .is_err());
    let new_command = current.command(next, "RuneActivateCommand", &[8, 1]);
    let id = fresh.command("RuneActivateCommand", &[8, 1]).await;
    fresh.ack(id).await;
    assert!(new_command.await.unwrap().is_ok());
    terminal.barrier(&mut fresh).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn silent_broker_times_out_pending_command_without_retransmission() {
    let mut terminal = Terminal::new(1).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.arm(false).await.unwrap();
    let command = panel.command(epoch, "CommonCommand", &[8, 2, 16, 1]);
    broker.command("CommonCommand", &[8, 2, 16, 1]).await;
    // Continue answering PINGREQ so that only the missing PUBACK expires.
    assert_eq!(broker.read().await, None);
    assert!(command.await.unwrap().is_err());
    assert!(panel.request(json!({"op":"status"})).await.is_err());
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn relative_motion_is_consumed_once_and_stop_writes_a_release_before_the_next_command() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.drive(&mut broker).await;
    broker.keyboard(HELD, HELD).await;
    panel
        .request(json!({
            "op":"input","epoch":epoch,"serial":2,"motion":[2,0,0],"keys":2,"buttons":2
        }))
        .await
        .unwrap();
    let next = [8, 2, 16, 0, 24, 0, 32, 0, 40, 1, 48, 2, 56, 0];
    broker.keyboard(&next, HELD).await;
    let stopped = panel
        .request(json!({"op":"stop","epoch":epoch}))
        .await
        .unwrap();
    assert_eq!(stopped["armed"], true);
    assert_eq!(stopped["driving"], false);
    let next_held = [8, 0, 16, 0, 24, 0, 32, 0, 40, 1, 48, 2, 56, 0];
    broker.keyboard(ZERO, &next_held).await;
    assert!(panel
        .request(json!({"op":"start","epoch":epoch}))
        .await
        .is_err());
    terminal.barrier(&mut broker).await;
    let next_epoch = stopped["epoch"].as_u64().unwrap();
    let command = panel.command(next_epoch, "CommonCommand", &[8, 3]);
    let id = broker.command("CommonCommand", &[8, 3]).await;
    broker.ack(id).await;
    assert!(command.await.unwrap().is_ok());
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn native_input_watchdog_releases_without_frontend_polling() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    panel.drive(&mut broker).await;
    broker.keyboard(ZERO, HELD).await;
    let stopped = panel.status().await;
    assert_eq!(stopped["armed"], false);
    assert_eq!(stopped["driving"], false);
    assert_eq!(stopped["lastKeys"], 0);
    assert_eq!(stopped["buttons"], 0);
    assert!(stopped["reason"].as_str().unwrap().contains("键鼠心跳"));
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn interruption_and_disconnect_write_neutral_before_closing_the_socket() {
    let mut terminal = Terminal::new(104).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    panel.drive(&mut broker).await;
    panel.handle.interrupt("窗口失焦", false);
    broker.keyboard(ZERO, HELD).await;
    assert_eq!(panel.status().await["armed"], false);
    terminal.barrier(&mut broker).await;
    terminal.live(&mut broker).await;
    panel.drive(&mut broker).await;
    let handle = panel.handle.clone();
    let closing = tokio::task::spawn_blocking(move || handle.interrupt("窗口关闭", true));
    broker.keyboard(ZERO, HELD).await;
    bounded(closing).await.unwrap();
    let idle = panel.status().await;
    assert_eq!(idle["armed"], false);
    assert_eq!(idle["keyboard"], false);
    assert_eq!(idle["driving"], false);
    assert_eq!(idle["pendingInputs"], 0);
    assert_eq!(idle["inputAcked"], idle["frames"]);
    assert_eq!(idle["release"], "归零帧已获代理确认");
    terminal.live(&mut broker).await;
    panel.drive(&mut broker).await;
    let (disconnected, ()) =
        tokio::join!(terminal.runtime.disconnect(), broker.keyboard(ZERO, HELD));
    disconnected.unwrap();
    assert_eq!(broker.packet().await, Packet::Disconnect);
    assert_eq!(broker.read().await, None);
    assert!(!terminal.runtime.get_state().await.connected);
    assert!(terminal.runtime.control().is_none());
}

#[tokio::test]
async fn live_identity_change_revokes_held_keys_and_requires_manual_rearm() {
    let mut terminal = Terminal::new(1).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.drive(&mut broker).await;
    terminal
        .down(&mut broker, "RobotStaticStatus", &[32, 101])
        .await;
    broker.keyboard(ZERO, HELD).await;
    assert_eq!(panel.status().await["armed"], false);
    assert!(panel.arm(true).await.is_err());
    terminal.live(&mut broker).await;
    assert!(panel
        .request(json!({"op":"start", "epoch":epoch}))
        .await
        .is_err());
    terminal.barrier(&mut broker).await;
    assert!(panel.arm(true).await.is_ok());
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn same_stage_round_change_revokes_input_and_requires_new_round_identity() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.drive(&mut broker).await;
    // A sparse update cannot erase the last explicitly observed round.
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 4])
        .await;
    assert_eq!(panel.status().await["driving"], true);
    terminal
        .down(&mut broker, "GameStatus", &[8, 2, 40, 4, 48, 164, 3])
        .await;
    broker.keyboard(ZERO, HELD).await;
    terminal.barrier(&mut broker).await;
    let state = panel.status().await;
    assert_eq!(state["stage"], 4);
    assert_eq!(state["armed"], false);
    assert_eq!(state["driving"], false);
    assert!(state["observedId"].is_null() && state["robotAgeMs"].is_null());
    assert_eq!(state["inputAcked"], state["frames"]);
    assert!(state["reason"].as_str().unwrap().contains("局号"));
    let stale = panel
        .request(json!({
            "op":"input","epoch":epoch,"serial":2,"motion":[0,0,0],"keys":1,"buttons":1
        }))
        .await
        .unwrap_err();
    assert!(stale.contains("局号") && stale.contains("旧操作已失效"));
    assert!(panel.arm(true).await.is_err());
    terminal
        .down(
            &mut broker,
            "RobotStaticStatus",
            &[8, 1, 16, 0, 24, 1, 32, 3],
        )
        .await;
    let current = panel.arm(true).await.unwrap();
    assert_ne!(current, epoch);
    assert_eq!(panel.status().await["driving"], false);
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn same_stage_round_change_resets_dart_feedback_and_window_but_not_command_serial() {
    let mut terminal = Terminal::new(6).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let sync = "DartSelectTargetStatusSync";
    let epoch = panel.arm(false).await.unwrap();
    terminal.down(&mut broker, sync, &[8, 1, 16, 2]).await;
    terminal
        .down(&mut broker, "Event", &[8, 9, 18, 3, b'1', b',', b'1'])
        .await;
    assert_eq!(panel.status().await["dartSwitch"], true);
    let pending = panel
        .confirmed(&mut broker, epoch, "DartCommand", &[8, 2])
        .await;
    assert!(pending["dartPending"].is_string());
    terminal
        .down(&mut broker, "GameStatus", &[8, 2, 40, 4, 48, 172, 2])
        .await;
    let state = panel.status().await;
    assert_eq!(state["armed"], false);
    assert_eq!(state["dartSwitch"], false);
    assert!(state["dartPending"].is_null());
    assert_eq!(state["commandSerial"], 1);
    assert!(panel.arm(false).await.is_err());
    terminal
        .down(&mut broker, "RobotStaticStatus", &[32, 6])
        .await;
    panel.arm(false).await.unwrap();
    assert!(panel.status().await["dartOpenBlock"]
        .as_str()
        .unwrap()
        .contains("回传"));
    terminal.down(&mut broker, sync, &[8, 1, 16, 0]).await;
    assert!(panel.status().await["dartOpenBlock"].is_null());
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn active_play_requires_positive_countdown_and_settlement_always_blocks_control() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    panel.drive(&mut broker).await;
    // Per §2.2.3, fields 9 and 10 are meaningful only in stage 5.
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 100, 72, 1, 80, 6])
        .await;
    assert_eq!(panel.status().await["driving"], true);
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 56, 100])
        .await;
    broker.keyboard(ZERO, HELD).await;
    terminal.barrier(&mut broker).await;
    let stopped = panel.status().await;
    assert!(stopped["remaining"].is_null());
    assert!(stopped["armBlock"].as_str().unwrap().contains("倒计时"));
    assert_eq!(stopped["armed"], false);
    assert!(panel.arm(false).await.is_err());
    for reason in [0, 1, 5, 6, 7, 8] {
        terminal
            .down(
                &mut broker,
                "GameStatus",
                &[40, 5, 48, 90, 72, 0, 80, reason],
            )
            .await;
        assert!(panel.arm(false).await.is_err());
    }
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 1])
        .await;
    assert!(panel.arm(false).await.is_ok());
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 0])
        .await;
    assert_eq!(panel.status().await["armed"], false);
    assert!(panel.arm(false).await.is_err());
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn sparse_or_unknown_robot_state_stops_direct_input_but_keeps_respawn_available() {
    let mut terminal = Terminal::new(103).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    panel.drive(&mut broker).await;
    let robot = "RobotStaticStatus";
    terminal.down(&mut broker, robot, &[32, 103]).await;
    broker.keyboard(ZERO, HELD).await;
    terminal.barrier(&mut broker).await;
    assert_eq!(panel.status().await["armed"], false);
    let epoch = panel.arm(true).await.unwrap();
    for body in [
        &[32, 103][..],
        &[16, 0, 24, 1, 32, 103],
        &[8, 1, 24, 1, 32, 103],
        &[8, 1, 16, 0, 32, 103],
        &[8, 1, 16, 0, 24, 0, 32, 103],
        &[8, 0, 16, 0, 24, 1, 32, 103],
        &[8, 1, 16, 1, 24, 1, 32, 103],
        &[8, 1, 16, 0, 24, 2, 32, 103],
    ] {
        terminal.down(&mut broker, robot, body).await;
        let status = panel.status().await;
        assert_eq!(status["observedId"], 103);
        assert!(status["armBlock"].is_null());
        assert!(status["driveBlock"].is_string());
        assert!(panel
            .request(json!({"op":"start","epoch":epoch}))
            .await
            .is_err());
        assert!(panel
            .command(epoch, "CustomControl", &[10, 1, 42])
            .await
            .unwrap()
            .is_err());
    }
    terminal.barrier(&mut broker).await;
    let respawn = panel
        .confirmed(&mut broker, epoch, "CommonCommand", &[8, 3])
        .await;
    assert_eq!(respawn["acknowledged"], 1);
    terminal
        .down(&mut broker, robot, &[8, 1, 16, 0, 24, 1, 32, 103])
        .await;
    let custom = panel
        .confirmed(&mut broker, epoch, "CustomControl", &[10, 1, 42])
        .await;
    assert_eq!(custom["acknowledged"], 2);
    assert!(custom["driveBlock"].is_null());
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn socket_loss_while_driving_never_carries_keys_or_a_pending_release_into_a_new_session() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.drive(&mut broker).await;
    drop(broker);

    let (mut fresh, current) = terminal.accept(&[]).await;
    let state = current.status().await;
    assert_eq!(state["lastKeys"], 0);
    assert_eq!(state["buttons"], 0);
    assert!(state["release"].as_str().unwrap().contains("未送达"));
    terminal.live(&mut fresh).await;
    let stale =
        json!({"op":"input","epoch":epoch,"serial":2,"motion":[4,6,0],"keys":1,"buttons":1});
    assert!(panel.request(stale.clone()).await.is_err());
    assert!(current.request(stale).await.is_err());
    terminal.barrier(&mut fresh).await;
    current.drive(&mut fresh).await;
    let (disconnected, ()) =
        tokio::join!(terminal.runtime.disconnect(), fresh.keyboard(ZERO, HELD));
    disconnected.unwrap();
    assert_eq!(fresh.packet().await, Packet::Disconnect);
}

#[tokio::test]
async fn duplicate_input_serial_and_an_expired_request_each_end_the_drive() {
    let mut terminal = Terminal::new(4).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    for expired in [false, true] {
        terminal.live(&mut broker).await;
        let epoch = panel.drive(&mut broker).await;
        let input: ControlRequest = serde_json::from_value(json!({
            "connectionId":panel.connection, "sentAt":timestamp() - if expired { 2000 } else { 0 },
            "action":{"op":"input","epoch":epoch,"serial":if expired {2} else {1},
                      "motion":[12,4,0],"keys":5,"buttons":2}
        }))
        .unwrap();
        assert!(bounded(panel.handle.request(input)).await.is_err());
        broker.keyboard(ZERO, HELD).await;
        assert_eq!(panel.status().await["armed"], false);
        terminal.barrier(&mut broker).await;
    }
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn keyboard_wire_stays_below_the_protocol_ceiling_and_stops_at_countdown_zero() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let start = std::time::Instant::now();
    let epoch = panel.drive(&mut broker).await;
    for serial in 2..=21 {
        panel
            .request(json!({
                "op":"input","epoch":epoch,"serial":serial,"motion":[0,0,0],"keys":32769,"buttons":5
            }))
            .await
            .unwrap();
        broker.keyboard(HELD, HELD).await;
        if serial % 5 == 0 {
            panel
                .request(json!({"op":"status", "epoch":epoch}))
                .await
                .unwrap();
            terminal.down(&mut broker, "GameStatus", GAME).await;
        }
    }
    // At least 22 samples including initial neutral and movement. Test a lower
    // bound on total time, not per-read jitter introduced by TCP coalescing.
    assert!(start.elapsed() >= Duration::from_millis(280));
    let status = panel.status().await;
    assert!(status["frames"].as_u64().unwrap() >= 22);
    assert!(status["hz"].as_f64().unwrap() <= 75.001);
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 0])
        .await;
    broker.keyboard(ZERO, HELD).await;
    assert_eq!(panel.status().await["armed"], false);
    assert!(panel.arm(true).await.is_err());
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn preparation_selection_and_countdown_have_distinct_authority() {
    let mut terminal = Terminal::new(103).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal
        .down(&mut broker, "RobotStaticStatus", &[32, 103])
        .await;
    terminal
        .down(&mut broker, "GameStatus", &[40, 1, 48, 30])
        .await;
    let epoch = panel.status().await["epoch"].clone();
    for (real, robot) in [(true, 103), (false, 3)] {
        assert!(panel
            .request(json!({
                "op":"arm", "real":real, "robot":robot, "keyboard":true, "epoch":epoch
            }))
            .await
            .is_err());
    }
    let epoch = panel.arm(true).await.unwrap();
    assert!(panel
        .request(json!({"op":"start","epoch":epoch}))
        .await
        .is_err());
    let topic = "RobotPerformanceSelectionCommand";
    let selection = panel.command(epoch, topic, &[8, 1, 16, 2]);
    let id = broker.command(topic, &[8, 1, 16, 2]).await;
    broker.ack(id).await;
    assert!(selection.await.unwrap().is_ok());
    terminal.down(&mut broker, "GameStatus", &[40, 2]).await;
    assert_eq!(panel.status().await["armed"], false);
    let ready = panel.arm(true).await.unwrap();
    terminal
        .down(&mut broker, "GameStatus", &[40, 3, 48, 5])
        .await;
    assert!(panel
        .request(json!({"op":"start","epoch":ready}))
        .await
        .is_err());
    assert!(panel
        .command(ready, "CommonCommand", &[8, 3])
        .await
        .unwrap()
        .is_err());
    terminal.barrier(&mut broker).await;
    terminal.down(&mut broker, "GameStatus", GAME).await;
    assert_eq!(panel.status().await["driving"], false);
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn a_valid_hit_allows_a_single_manual_target_change_for_the_same_open_gate() {
    let mut terminal = Terminal::new(106).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.arm(false).await.unwrap();
    let sync = "DartSelectTargetStatusSync";
    let hit = [8, 9, 18, 3, b'2', b',', b'1'];
    let topic = "DartCommand";
    terminal.down(&mut broker, sync, &[8, 1, 16, 1]).await;
    terminal.down(&mut broker, "Event", &hit).await;
    terminal.down(&mut broker, sync, &[8, 1, 16, 2]).await;
    terminal
        .down(&mut broker, "Event", &[8, 9, 18, 3, b'1', b',', b'1'])
        .await;
    assert_eq!(panel.status().await["dartSwitch"], false);
    assert!(panel.command(epoch, topic, &[8, 2]).await.unwrap().is_err());
    terminal.down(&mut broker, "Event", &hit).await;
    assert_eq!(panel.status().await["dartSwitch"], true);
    terminal.barrier(&mut broker).await;
    let change = panel.command(epoch, topic, &[8, 2]);
    let id = broker.command(topic, &[8, 2]).await;
    broker.ack(id).await;
    assert_eq!(change.await.unwrap().unwrap()["dartSwitch"], false);
    terminal.down(&mut broker, sync, &[8, 1, 16, 2]).await;
    terminal.down(&mut broker, "Event", &hit).await;
    assert_eq!(panel.status().await["dartSwitch"], false);
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn heavy_commands_and_self_map_marker_use_distinct_topics_and_map_cooldown() {
    let mut terminal = Terminal::new(101).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.arm(false).await.unwrap();
    let assembly = panel.command(epoch, "AssemblyCommand", &[8, 0, 16, 1]);
    let id = broker.command("AssemblyCommand", &[8, 0, 16, 1]).await;
    broker.ack(id).await;
    assert!(assembly.await.unwrap().is_ok());

    let topic = "MapClickCmd";
    assert_eq!(panel.status().await["mapCooldownMs"], 0);
    let mut marker = [8, 0, 18, 7, 103, 0, 0, 0, 0, 0, 0, 24, 1, 32, 3, 48, 2];
    assert!(panel.command(epoch, topic, &marker).await.unwrap().is_err());
    assert_eq!(panel.status().await["mapCooldownMs"], 0);
    marker[4] = 101;
    let sent = panel.command(epoch, topic, &marker);
    let id = broker.command(topic, &marker).await;
    broker.ack(id).await;
    assert_eq!(sent.await.unwrap().unwrap()["acknowledged"], 2);
    // A mirrored MapClickInfo is telemetry, never a request to repeat the marker.
    terminal.down(&mut broker, "MapClickInfo", &marker).await;
    assert!(panel.command(epoch, topic, &marker).await.unwrap().is_err());
    assert!((1..=3000).contains(&panel.status().await["mapCooldownMs"].as_u64().unwrap()));
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn sentry_result_does_not_substitute_for_or_duplicate_a_mqtt_acknowledgement() {
    let mut terminal = Terminal::new(7).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    assert!(panel.arm(true).await.is_err());
    let epoch = panel.arm(false).await.unwrap();
    let sent = panel.command(epoch, "SentryCtrlCommand", &[8, 8]);
    let id = broker.command("SentryCtrlCommand", &[8, 8]).await;
    terminal
        .down(&mut broker, "SentryCtrlResult", &[8, 8, 16, 1])
        .await;
    assert_eq!(panel.status().await["acknowledged"], 0);
    assert!(!sent.is_finished());
    broker.ack(id).await;
    assert_eq!(sent.await.unwrap().unwrap()["acknowledged"], 1);
    terminal
        .down(&mut broker, "SentryCtrlResult", &[8, 7, 16, 0])
        .await;
    assert_eq!(panel.status().await["acknowledged"], 1);
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn commands_require_positive_increasing_serials_even_after_rearming() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.arm(false).await.unwrap();
    let custom = |epoch, serial| {
        json!({
            "op":"command", "epoch":epoch, "serial":serial, "topic":"CustomControl", "payload":[10,1,42]
        })
    };
    let mut missing = custom(epoch, 1);
    missing.as_object_mut().unwrap().remove("serial");
    assert!(serde_json::from_value::<ControlRequest>(json!({
        "connectionId":panel.connection, "sentAt":timestamp(), "action":missing
    }))
    .is_err());
    assert!(panel.request(custom(epoch, 0)).await.is_err());
    panel.serial.store(1, Ordering::Relaxed);
    let sent = panel
        .confirmed(&mut broker, epoch, "CommonCommand", &[8, 3])
        .await;
    assert_eq!(sent["commandSerial"], 2);
    assert!(panel.request(custom(epoch, 1)).await.is_err());
    assert!(panel.request(custom(epoch, 2)).await.is_err());
    panel.request(json!({"op":"disarm"})).await.unwrap();
    let next = panel.arm(false).await.unwrap();
    assert!(panel.request(custom(next, 2)).await.is_err());
    assert!(panel.request(custom(epoch, 900)).await.is_err());
    terminal.barrier(&mut broker).await;
    let result = panel
        .confirmed(&mut broker, next, "CustomControl", &[10, 1, 42])
        .await;
    assert_eq!(result["commandSerial"], 3);
    assert_eq!(result["commands"], 2);
    assert_eq!(result["acknowledged"], 2);
    assert_eq!(result["inputAcked"], 0);
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn stale_old_epoch_requests_cannot_disarm_replace_or_stop_a_new_drive() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let old = panel.arm(true).await.unwrap();
    panel.request(json!({"op":"disarm"})).await.unwrap();
    let current = panel.drive(&mut broker).await;
    for action in [
        json!({"op":"input","epoch":old,"serial":99,"motion":[8,6,4],"keys":3,"buttons":1}),
        json!({"op":"command","epoch":old,"serial":999,"topic":"CommonCommand","payload":[8,3]}),
        json!({"op":"arm","epoch":old,"robot":3,"real":false,"keyboard":true}),
        json!({"op":"start","epoch":old}),
        json!({"op":"stop","epoch":old}),
        json!({"op":"status","epoch":old}),
    ] {
        let request = serde_json::from_value(json!({
            "connectionId":panel.connection, "sentAt":timestamp() - 2000, "action":action
        }))
        .unwrap();
        assert!(bounded(panel.handle.request(request)).await.is_err());
    }
    let status = panel.status().await;
    assert_eq!(status["epoch"], current);
    assert_eq!(status["commandSerial"], 0);
    assert_eq!(status["armed"], true);
    assert_eq!(status["driving"], true);
    assert_eq!(status["lastKeys"], 32769);
    broker.keyboard(HELD, HELD).await;
    panel
        .request(json!({"op":"stop","epoch":current}))
        .await
        .unwrap();
    broker.keyboard(ZERO, HELD).await;
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn release_receipt_is_required_before_restarting_or_sending_a_command() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let current = panel.drive(&mut broker).await;
    let stopped = panel
        .request(json!({"op":"stop","epoch":current}))
        .await
        .unwrap();
    let epoch = stopped["epoch"].as_u64().unwrap();
    let neutral_id = loop {
        let Packet::Publish(p) = broker.packet().await else {
            panic!("expected release")
        };
        assert_eq!(p.topic, KEY);
        if p.payload.as_ref() == ZERO {
            break p.pkid;
        }
        assert_eq!(p.payload.as_ref(), HELD);
        broker.ack(p.pkid).await;
    };
    broker.ack(1).await;
    terminal.barrier(&mut broker).await;
    let state = panel.status().await;
    assert_eq!(state["pendingInputs"], 1);
    assert_eq!(
        state["frames"].as_u64().unwrap(),
        state["inputAcked"].as_u64().unwrap() + 1
    );
    assert!(state["driveBlock"].is_string());
    assert_eq!(state["acknowledged"], 0);
    assert!(panel
        .request(json!({"op":"start","epoch":epoch}))
        .await
        .is_err());
    assert!(panel
        .command(epoch, "CommonCommand", &[8, 3])
        .await
        .unwrap()
        .is_err());
    broker.ack(neutral_id).await;
    broker.ack(neutral_id).await;
    terminal.barrier(&mut broker).await;
    let state = panel.status().await;
    assert_eq!(state["pendingInputs"], 0);
    assert_eq!(state["inputAcked"], state["frames"]);
    assert_eq!(state["release"], "归零帧已获代理确认");
    let sent = panel
        .confirmed(&mut broker, epoch, "CommonCommand", &[8, 3])
        .await;
    assert_eq!(sent["acknowledged"], 1);
    assert_eq!(sent["inputAcked"], state["inputAcked"]);
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn uneven_fragmented_ack_batches_never_repeat_motion_or_bypass_the_release_fence() {
    let mut terminal = Terminal::new(104).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.drive(&mut broker).await;
    let mut serial = 1;
    // Allow several keyboard packets in flight. Vary batch sizes rather
    // than sleeping on a timing-sensitive test machine. Reverse ACK order,
    // include duplicates and split an MQTT header across two TCP writes.
    for size in [1, 4, 2, 5, 1, 3, 4, 2, 5] {
        let mut group = Vec::new();
        for _ in 0..size {
            serial += 1;
            let held = panel
                .request(json!({
                    "op":"input", "epoch":epoch, "serial":serial, "motion":[0,0,0],
                    "keys":32769, "buttons":5
                }))
                .await
                .unwrap();
            assert_eq!(held["driving"], true);
            // The initial relative movement was already consumed by drive().
            group.push(broker.command(KEY, HELD).await);
        }
        let mut bytes = BytesMut::new();
        for id in group.iter().rev().chain(group.last()) {
            PubAck::new(*id).write(&mut bytes).unwrap();
        }
        broker.send(&bytes[..1]).await;
        tokio::task::yield_now().await;
        broker.send(&bytes[1..]).await;
    }

    // Even a valid ACK for the final neutral must not dismiss an older
    // outstanding receipt or permit a new drive until all are accounted for.
    let overdue = broker.command(KEY, HELD).await;
    let stopped = panel
        .request(json!({"op":"stop","epoch":epoch}))
        .await
        .unwrap();
    broker.keyboard(ZERO, HELD).await;
    terminal.barrier(&mut broker).await;
    let remaining = panel.status().await;
    assert_eq!(remaining["pendingInputs"], 1);
    assert_eq!(remaining["armed"], true);
    assert_eq!(remaining["driving"], false);
    assert!(panel
        .request(json!({"op":"start","epoch":stopped["epoch"]}))
        .await
        .is_err());
    broker.ack(overdue).await;
    terminal.barrier(&mut broker).await;
    let end = panel.status().await;
    assert_eq!(end["frames"], end["inputAcked"]);
    assert_eq!(end["pendingInputs"], 0);
    assert_eq!(end["release"], "归零帧已获代理确认");
    assert_eq!(end["connectionId"], panel.connection);
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn full_ui_queue_does_not_hide_a_pause_from_the_native_input_watchdog() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.drive(&mut broker).await;
    // Do not drain any UI events. Deliver the pause behind a burst larger
    // than the UI's capacity. The independent native consumer must see it.
    let capacity = terminal.input.max_capacity();
    let mut bytes = BytesMut::new();
    for n in 0..capacity + 16 {
        Publish::new(
            "CustomByteBlock",
            QoS::AtMostOnce,
            [10, 4, 0x27, n as u8, 0, 0xff],
        )
        .write(&mut bytes)
        .unwrap();
    }
    let mut paused = GAME.to_vec();
    *paused.last_mut().unwrap() = 1;
    let mut pause = Publish::new("GameStatus", QoS::AtLeastOnce, paused);
    pause.pkid = 777;
    pause.write(&mut bytes).unwrap();
    broker.send(&bytes).await;
    loop {
        match broker.packet().await {
            Packet::PubAck(ack) if ack.pkid == 777 => break,
            Packet::Publish(p) if p.topic == KEY && p.payload.as_ref() == HELD => {
                broker.ack(p.pkid).await
            }
            packet => panic!("Unexpected packet before pause acknowledgement: {packet:?}"),
        }
    }
    broker.keyboard(ZERO, HELD).await;
    let after = panel.status().await;
    assert_eq!(after["driving"], false);
    assert_eq!(after["armed"], false);
    assert_eq!(after["armBlock"], "比赛已暂停");
    assert_eq!(terminal.input.len(), capacity);
    assert_eq!(terminal.runtime.get_state().await.dropped_inbound, 17);
    assert!(panel
        .request(json!({"op":"start","epoch":epoch}))
        .await
        .is_err());
    assert!(panel.arm(true).await.is_err());
    for _ in 0..capacity {
        assert_eq!(terminal.input.try_recv().unwrap().topic, "CustomByteBlock");
    }
    terminal.live(&mut broker).await;
    terminal.barrier(&mut broker).await;
    let restored = panel.status().await;
    assert_eq!(restored["armed"], false);
    assert_eq!(restored["driving"], false);
    assert_eq!(restored["pendingInputs"], 0);
    assert_eq!(restored["frames"], after["frames"]);
    assert_eq!(restored["inputAcked"], after["frames"]);
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn lost_input_receipts_retire_the_stream_despite_fresh_local_input_and_never_replay() {
    let mut terminal = Terminal::new(3).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.drive(&mut broker).await;
    let withheld = broker.command(KEY, HELD).await;
    // ACK a newer frame out of order while withholding the older one.
    let newer = broker.command(KEY, HELD).await;
    assert_ne!(withheld, newer);
    broker.ack(newer).await;
    let mut frames = 2;
    let mut released = false;
    while let Some(packet) = broker.read().await {
        let Packet::Publish(p) = packet else {
            panic!("unexpected packet during loss")
        };
        assert_eq!(p.topic, KEY);
        assert!(!released, "nothing may follow a release on a failed link");
        frames += 1;
        // 75 Hz with a 120 ms receipt budget permits nine held samples
        // followed by at most one best-effort neutral before reset.
        assert!(frames <= 10);
        if p.payload.as_ref() == ZERO {
            released = true;
            continue;
        }
        assert_eq!(p.payload.as_ref(), HELD);
        let _ = panel.request(json!({
            "op":"input", "epoch":epoch, "serial":frames, "motion":[0,0,0], "keys":32769, "buttons":5
        })).await;
    }
    assert!(panel.request(json!({"op":"status"})).await.is_err());
    let (mut fresh, current) = terminal.accept(&[]).await;
    let state = current.status().await;
    assert_eq!(state["inputAcked"], 3);
    assert_eq!(state["pendingInputs"], 0);
    assert!(state["frames"].as_u64().unwrap() > 3);
    assert_eq!(state["unconfirmed"], 0);
    assert_eq!(state["lastKeys"], 0);
    assert_eq!(state["buttons"], 0);
    assert_eq!(state["commandSerial"], 0);
    assert!(state["release"].as_str().unwrap().contains("确认未知"));
    terminal.live(&mut fresh).await;
    terminal.barrier(&mut fresh).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn opening_rechecks_the_reviewed_dart_target_without_altering_the_official_payload() {
    let mut terminal = Terminal::new(106).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 100])
        .await;
    let epoch = panel.arm(false).await.unwrap();
    let sync = "DartSelectTargetStatusSync";
    let topic = "DartCommand";
    assert!(panel.open_dart(epoch, 1).await.unwrap().is_err());
    terminal.down(&mut broker, sync, &[8, 1, 16, 0]).await;
    assert!(panel.status().await["dartOpenBlock"].is_null());
    assert!(panel
        .command(epoch, topic, &[16, 1])
        .await
        .unwrap()
        .is_err());
    for invalid in [0, 6, u32::MAX] {
        assert!(panel.open_dart(epoch, invalid).await.unwrap().is_err());
    }
    // The reviewed target was 1. A new live selection arrives while the
    // reviewed request is still crossing IPC, with no door or epoch change.
    terminal.down(&mut broker, sync, &[8, 2, 16, 0]).await;
    let error = panel.open_dart(epoch, 1).await.unwrap().unwrap_err();
    assert!(error.contains("目标已变化"));
    let state = panel.status().await;
    assert_eq!(state["commands"], 0);
    assert!(state["dartPending"].is_null());
    terminal.barrier(&mut broker).await;
    let current = panel.open_dart(epoch, 2);
    let id = broker.command(topic, &[16, 1]).await;
    broker.ack(id).await;
    let accepted = current.await.unwrap().unwrap();
    assert_eq!(accepted["acknowledged"], 1);
    assert!(accepted["dartPending"].is_string());
    terminal.down(&mut broker, sync, &[8, 1, 16, 2]).await;
    assert!(panel.status().await["dartPending"].is_string());
    terminal.down(&mut broker, sync, &[8, 2, 16, 2]).await;
    assert!(panel.status().await["dartPending"].is_null());
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn dart_actions_wait_for_matching_target_and_door_feedback_even_after_puback() {
    let mut terminal = Terminal::new(6).await;
    let (mut broker, panel) = terminal.accept(&[]).await;
    terminal.live(&mut broker).await;
    let epoch = panel.arm(false).await.unwrap();
    let sync = "DartSelectTargetStatusSync";
    let topic = "DartCommand";
    let launch = [8, 2, 24, 1];
    terminal.down(&mut broker, sync, &[8, 1, 16, 0]).await;
    let chosen = panel.confirmed(&mut broker, epoch, topic, &[8, 2]).await;
    assert!(chosen["dartPending"].is_string());
    terminal.down(&mut broker, sync, &[8, 1, 16, 0]).await;
    assert_eq!(
        panel.open_dart(epoch, 2).await.unwrap().unwrap_err(),
        chosen["dartPending"]
    );
    terminal.down(&mut broker, sync, &[8, 2, 16, 0]).await;
    assert!(panel.status().await["dartPending"].is_null());
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 134, 3])
        .await; // 6:30
    let block = panel.status().await["dartOpenBlock"].clone();
    assert!(block.as_str().unwrap().contains("6:29"));
    assert_eq!(panel.open_dart(epoch, 2).await.unwrap().unwrap_err(), block);
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 133, 3])
        .await; // 6:29
    assert!(panel.status().await["dartOpenBlock"].is_null());
    tokio::time::sleep(Duration::from_millis(110)).await;
    let opening = panel.open_dart(epoch, 2);
    let id = broker.command(topic, &[16, 1]).await;
    broker.ack(id).await;
    let opened = opening.await.unwrap().unwrap();
    assert!(opened["dartPending"].is_string());
    // One opening cycle. A real closed status after a reported opening
    // would start the cooldown and consume a second opportunity on reopen.
    for stale in [[8, 2, 16, 0], [8, 2, 16, 1], [8, 1, 16, 2], [8, 2, 16, 3]] {
        terminal.down(&mut broker, sync, &stale).await;
        assert_eq!(
            panel
                .command(epoch, topic, &launch)
                .await
                .unwrap()
                .unwrap_err(),
            opened["dartPending"]
        );
    }
    terminal.down(&mut broker, sync, &[8, 2, 16, 2]).await;
    assert!(panel.status().await["dartPending"].is_null());
    tokio::time::sleep(Duration::from_millis(110)).await;
    let launched = panel.confirmed(&mut broker, epoch, topic, &launch).await;
    assert!(launched["dartPending"].is_string());
    tokio::time::sleep(Duration::from_millis(110)).await;
    assert_eq!(
        panel
            .command(epoch, topic, &launch)
            .await
            .unwrap()
            .unwrap_err(),
        launched["dartPending"]
    );
    // A standalone close remains available without launch feedback.
    let closing = panel.confirmed(&mut broker, epoch, topic, &[16, 0]).await;
    terminal.down(&mut broker, sync, &[8, 2, 16, 2]).await;
    assert_eq!(
        panel
            .command(epoch, topic, &launch)
            .await
            .unwrap()
            .unwrap_err(),
        closing["dartPending"]
    );
    terminal.down(&mut broker, sync, &[8, 2, 16, 0]).await;
    let status = panel.status().await;
    assert!(status["dartPending"].is_null());
    assert!(status["dartOpenBlock"].as_str().unwrap().contains("2:59"));
    terminal
        .down(&mut broker, "GameStatus", &[40, 4, 48, 179, 1])
        .await; // 2:59
    assert!(panel.status().await["dartOpenBlock"]
        .as_str()
        .unwrap()
        .contains("冷却"));
    assert_eq!(status["acknowledged"], 4);
    terminal.barrier(&mut broker).await;
    terminal.runtime.disconnect().await.unwrap();
}

#[tokio::test]
async fn short_connack_cycles_back_off_until_subscriptions_and_ping_succeed() {
    let mut terminal = Terminal::new(3).await;
    let (first, _) = terminal.accept(&[]).await;
    drop(first);
    let (second, _) = terminal.accept(&[]).await;
    assert_eq!(terminal.runtime.get_state().await.retry_attempt, 1);
    drop(second);
    let (mut stable, _) = terminal.accept(&[]).await;
    assert_eq!(terminal.runtime.get_state().await.retry_attempt, 2);
    // An unsolicited PINGRESP cannot prove a healthy round trip.
    stable.send(&[0xd0, 0]).await;
    terminal.barrier(&mut stable).await;
    assert_eq!(terminal.runtime.get_state().await.retry_attempt, 2);
    let mut ping = [0u8; 2];
    bounded(stable.socket.read_exact(&mut ping)).await.unwrap();
    assert_eq!(ping, [0xc0, 0]);
    stable.send(&[0xd0, 0]).await;
    terminal.barrier(&mut stable).await;
    assert_eq!(terminal.runtime.get_state().await.retry_attempt, 0);
    terminal.runtime.disconnect().await.unwrap();
}

// Exercise the real=true consent bit independently of cable availability.
// Validation is pure, binding any match endpoint is deliberately out of scope.
#[test]
fn competition_configuration_matrix_is_disjoint_from_training() {
    let config = MqttConfig {
        profile: ConnectionProfile::Competition,
        broker_host: "192.168.12.1".into(),
        broker_port: 3333,
        client_id: "104".into(),
        ..MqttConfig::default()
    };
    for id in 0u16..=255 {
        let mut value = config.clone();
        value.client_id = id.to_string();
        assert_eq!(
            value.validate_transport().is_ok(),
            matches!(id, 1 | 3 | 4 | 6 | 7 | 101 | 103 | 104 | 106 | 107),
            "Unexpected identity verdict for {id}"
        );
    }
    for id in ["", "03", " 3", "3 ", "rmuc", "104.0", "104\0"] {
        let mut invalid = config.clone();
        invalid.client_id = id.into();
        assert!(invalid.validate_transport().is_err());
    }
    for (host, port) in [
        ("192.168.12.2", 3333),
        ("192.168.12.1", 3334),
        ("192.168.12.1", 1883),
        ("127.0.0.1", 3333),
        ("localhost", 3333),
        ("::1", 3333),
    ] {
        let mut invalid = config.clone();
        invalid.broker_host = host.into();
        invalid.broker_port = port;
        assert!(invalid.validate_transport().is_err());
    }
    for field in [true, false] {
        let mut credentials = config.clone();
        if field {
            credentials.username = Some("field".into());
        } else {
            credentials.password = Some(String::new());
        }
        assert!(credentials.validate_transport().is_err());
    }
    let mut rehearsal = config;
    rehearsal.profile = ConnectionProfile::Rehearsal;
    assert!(rehearsal.validate_transport().is_err());
    rehearsal.broker_host = "127.0.0.1".into();
    assert!(rehearsal.validate_transport().is_ok());
}

#[tokio::test]
async fn competition_identity_commands_and_release_on_an_isolated_writer() {
    // Attach two already-open localhost sockets in this test module only.
    // This cannot change either production endpoint or the transport policy.
    let listener = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
    let tx = Arc::new(
        TcpStream::connect(listener.local_addr().unwrap())
            .await
            .unwrap(),
    );
    tx.set_nodelay(true).unwrap();
    tx.writable().await.unwrap();
    let (socket, addr) = listener.accept().await.unwrap();
    assert!(addr.ip().is_loopback());
    let mut broker = Broker {
        socket,
        pending: BytesMut::new(),
        outbound_ids: BTreeSet::new(),
    };
    let handle = ControlHandle::new(true, 104).unwrap();
    let connection = String::from("test-competition-104");
    {
        let mut link = handle.lock();
        link.attach(tx, connection.clone()).unwrap();
        let gate = &mut link.gate;
        gate.granted.extend(DOWNLINKS.iter().map(|s| s.to_string()));
        let now = std::time::Instant::now();
        gate.observe("GameStatus", GAME, now);
        gate.observe("RobotStaticStatus", &[8, 1, 16, 0, 24, 1, 32, 104], now);
    }
    let panel = Panel {
        connection,
        handle: handle.clone(),
        robot: 104,
        serial: Arc::new(AtomicU32::new(0)),
    };
    let status = panel.status().await;
    assert_eq!(status["real"], true);
    assert_eq!(status["subscriptions"], 23);
    assert!(
        panel.arm(true).await.is_err(),
        "A rehearsal consent must be rejected by a real gate"
    );
    assert!(!panel.status().await["armed"].as_bool().unwrap());

    let state = panel
        .request(json!({
            "op":"arm","real":true,"robot":104,"keyboard":true,"epoch":status["epoch"]
        }))
        .await
        .unwrap();
    let armed = state["epoch"].as_u64().unwrap();
    let command = panel.command(armed, "CommonCommand", &[8, 1, 16, 10]);
    let id = broker.command("CommonCommand", &[8, 1, 16, 10]).await;
    handle.ack(id);
    assert_eq!(command.await.unwrap().unwrap()["acknowledged"], 1);
    let active = panel
        .request(json!({"op":"start","epoch":armed}))
        .await
        .unwrap();
    let epoch = active["epoch"].clone();
    panel.request(json!({"op":"input","epoch":epoch,"serial":1,"motion":[7,-2,5],"keys":32769,"buttons":5})).await.unwrap();
    for (count, expected) in [ZERO, MOVE, ZERO].into_iter().enumerate() {
        if count == 2 {
            handle.interrupt("失焦测试", false);
        }
        loop {
            let Packet::Publish(p) = broker.packet().await else {
                panic!("Expected a keyboard packet")
            };
            assert_eq!(p.topic, KEY);
            handle.ack(p.pkid);
            if p.payload.as_ref() == expected {
                break;
            }
            match count {
                1 => assert_eq!(p.payload.as_ref(), ZERO),
                2 => assert_eq!(p.payload.as_ref(), HELD),
                _ => panic!("first packet must be neutral"),
            }
        }
    }
    let final_state = panel.status().await;
    assert_eq!(final_state["armed"], false);
    assert_eq!(final_state["driving"], false);
    assert_eq!(final_state["frames"], final_state["inputAcked"]);
    assert_eq!(final_state["pendingInputs"], 0);
    assert!(panel
        .request(
            json!({"op":"input","epoch":epoch,"serial":2,"motion":[0,0,0],"keys":1,"buttons":0})
        )
        .await
        .is_err());
    handle.shutdown();
}
