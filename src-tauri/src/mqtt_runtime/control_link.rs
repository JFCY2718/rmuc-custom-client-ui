//! Competition and loopback rehearsal use exactly the same MQTT 3.1.1
//! packet codec, clean sessions, control gate, writer and subscriptions.
//! A fresh TCP connection has no outgoing request queue to replay.
use super::{
    control_sender::ControlHandle, timestamp, ConnectionProfile, ConnectionState, InboundMessage,
    MqttConfig, SessionDiagnostics, MAX_INBOUND_PAYLOAD_SIZE, MAX_RECONNECT_ATTEMPTS,
    MAX_RECONNECT_DELAY_MS, MIN_RECONNECT_DELAY_MS,
};
use bytes::BytesMut;
use rumqttc::{
    mqttbytes::v4, Connect, ConnectReturnCode, Packet, PubAck, QoS, Subscribe, SubscribeReasonCode,
};
use std::collections::BTreeSet;
use std::net::{Ipv4Addr, SocketAddr};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::net::{TcpSocket, TcpStream};
use tokio::sync::{mpsc, Notify, RwLock};
use tokio::task::JoinHandle;
use tokio::time::{interval, timeout, MissedTickBehavior};

pub(super) const TOPICS: [&str; 23] = [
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

struct Hooks {
    topics: Mutex<BTreeSet<String>>,
    ready: Notify,
}

impl Hooks {
    fn register(&self, topic: &str) -> Result<(), String> {
        if !TOPICS.contains(&topic) {
            return Err("比赛连接只能订阅 2027 下行主题".into());
        }
        let mut topics = self.topics.lock().map_err(|_| "订阅状态不可用")?;
        topics.insert(topic.into());
        if topics.len() == TOPICS.len() {
            self.ready.notify_one()
        }
        Ok(())
    }
    async fn wait_for_handlers(&self) -> Result<(), String> {
        let done = self.topics.lock().map_err(|_| "订阅状态不可用")?.len() == TOPICS.len();
        if !done {
            timeout(Duration::from_secs(6), self.ready.notified())
                .await
                .map_err(|_| "下行主题尚未注册完成")?;
        }
        Ok(())
    }
}
pub(super) struct Link {
    pub(super) control: ControlHandle,
    hooks: Arc<Hooks>,
    task: JoinHandle<()>,
}

struct Peer {
    config: MqttConfig,
    state: Arc<RwLock<ConnectionState>>,
    inbound: mpsc::Sender<InboundMessage>,
    control: ControlHandle,
    hooks: Arc<Hooks>,
}

fn socket(real: bool) -> Result<TcpSocket, String> {
    let tcp = TcpSocket::new_v4().map_err(|e| e.to_string())?;
    let ip = if real {
        Ipv4Addr::new(192, 168, 12, 2)
    } else {
        Ipv4Addr::LOCALHOST
    };
    tcp.bind(SocketAddr::from((ip, 0)))
        .map_err(|e| format!("无法绑定 {ip}，请核对有线网卡配置（{e}）"))?;
    Ok(tcp)
}

impl Link {
    pub(super) fn start(
        config: MqttConfig,
        state: Arc<RwLock<ConnectionState>>,
        inbound: mpsc::Sender<InboundMessage>,
    ) -> Result<Self, String> {
        config.validate_transport()?;
        let real = matches!(config.profile, ConnectionProfile::Competition);
        let first = socket(real)?;
        let control =
            ControlHandle::new(real, config.client_id.parse().map_err(|_| "无效机体编号")?)?;
        let hooks = Arc::new(Hooks {
            topics: Mutex::new(BTreeSet::new()),
            ready: Notify::new(),
        });
        let peer = Peer {
            config,
            state,
            inbound,
            control: control.clone(),
            hooks: hooks.clone(),
        };
        let task = tokio::spawn(peer.run(first));
        Ok(Self {
            control,
            hooks,
            task,
        })
    }
    pub(super) fn subscribe(&self, topic: &str) -> Result<(), String> {
        self.hooks.register(topic)
    }
    pub(super) async fn stop(mut self) {
        self.control.drain().await;
        self.control.shutdown();
        self.task.abort();
        let _ = (&mut self.task).await;
    }
}
impl Drop for Link {
    fn drop(&mut self) {
        self.control.interrupt("已退出", true);
        self.control.shutdown();
        self.task.abort();
    }
}

// Only cancel-safe readiness waits are raced with heartbeat and shutdown.
// The caller owns all unparsed bytes across every such wait.
async fn read_packet(tcp: &TcpStream, buf: &mut BytesMut) -> Result<Packet, String> {
    loop {
        if !buf.is_empty() {
            match v4::read(buf, MAX_INBOUND_PAYLOAD_SIZE) {
                Ok(packet) => return Ok(packet),
                Err(rumqttc::Error::InsufficientBytes(_)) => {}
                Err(e) => return Err(format!("MQTT 数据包错误：{e:?}")),
            }
        }
        tcp.readable().await.map_err(|e| e.to_string())?;
        let mut next = [0u8; 8192];
        match tcp.try_read(&mut next) {
            Ok(0) => return Err("MQTT 对端已关闭".into()),
            Ok(n) => buf.extend_from_slice(&next[..n]),
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {}
            Err(e) => return Err(e.to_string()),
        }
    }
}

async fn handshake(
    config: &MqttConfig,
    tcp: TcpSocket,
) -> Result<(Arc<TcpStream>, BytesMut), String> {
    use tokio::io::AsyncWriteExt;
    let remote = SocketAddr::new(
        config.broker_host.parse().map_err(|_| "MQTT 地址错误")?,
        config.broker_port,
    );
    let mut stream = tcp
        .connect(remote)
        .await
        .map_err(|e| format!("MQTT 连接失败：{e}"))?;
    stream.set_nodelay(true).map_err(|e| e.to_string())?;
    let mut hello = Connect::new(&config.client_id);
    hello.clean_session = true;
    hello.keep_alive = config.keep_alive as u16;
    let mut packet = BytesMut::new();
    hello.write(&mut packet).map_err(|_| "MQTT 握手参数错误")?;
    stream.write_all(&packet).await.map_err(|e| e.to_string())?;
    let mut buf = BytesMut::with_capacity(8192);
    match read_packet(&stream, &mut buf).await? {
        Packet::ConnAck(ack) if ack.code == ConnectReturnCode::Success && !ack.session_present => {}
        Packet::ConnAck(ack) => return Err(format!("MQTT 未接受新的独立会话：{:?}", ack.code)),
        _ => return Err("未收到 MQTT 连接确认".into()),
    }
    stream.writable().await.map_err(|e| e.to_string())?;
    Ok((Arc::new(stream), buf))
}

impl Peer {
    async fn run(self, first: TcpSocket) {
        let real = matches!(self.config.profile, ConnectionProfile::Competition);
        let mut attempts = 0;
        let mut initial = Some(first);
        loop {
            let result = match initial.take().map(Ok).unwrap_or_else(|| socket(real)) {
                Ok(socket) => self.session(socket, &mut attempts).await,
                Err(e) => Err(e),
            };
            self.control.retire();
            attempts += 1;
            {
                let mut state = self.state.write().await;
                state.failed(
                    attempts,
                    timestamp(),
                    result.err().unwrap_or_else(|| "对端断开".into()),
                );
            }
            if attempts > MAX_RECONNECT_ATTEMPTS {
                break;
            }
            let wait = MIN_RECONNECT_DELAY_MS
                .saturating_mul(2u64.saturating_pow(attempts - 1))
                .min(MAX_RECONNECT_DELAY_MS);
            tokio::time::sleep(Duration::from_millis(wait)).await;
        }
    }
    async fn session(&self, socket: TcpSocket, attempts: &mut u32) -> Result<(), String> {
        let (tcp, mut buf) = timeout(Duration::from_secs(4), handshake(&self.config, socket))
            .await
            .map_err(|_| "MQTT 握手超时")??;
        {
            let mut status = self.state.write().await;
            status.connack(timestamp());
            // CONNACK alone cannot demonstrate a usable session. Repeated
            // short connections must still back off and exhaust the budget.
            status.retry_attempt = *attempts;
            self.control.lock().attach(
                tcp.clone(),
                status.connection_id.clone().ok_or("连接编号丢失")?,
            )?;
        }
        self.hooks.wait_for_handlers().await?;
        let mut diagnostic = SessionDiagnostics::default();
        let mut buffer = BytesMut::new();
        for (i, topic) in TOPICS.iter().enumerate() {
            let mut sub = Subscribe::new(*topic, QoS::AtLeastOnce);
            sub.pkid = i as u16 + 1;
            sub.write(&mut buffer).map_err(|_| "订阅数据编码失败")?;
            diagnostic
                .awaiting_ack
                .push_back((sub.pkid, topic.to_string()));
        }
        self.control.raw(&buffer)?;
        let mut timer = interval(Duration::from_secs(2));
        timer.set_missed_tick_behavior(MissedTickBehavior::Skip);
        timer.tick().await;
        let mut ping = false;
        let mut ticks = 0;
        loop {
            tokio::select! {
                _=self.control.failed()=>{
                    if !self.control.lock().online(){return Err("发送失败或指令确认超时，请检查对端".into())}
                }
                _=timer.tick()=>{
                    ticks+=1;
                    if ticks>=2 && !diagnostic.awaiting_ack.is_empty(){return Err("MQTT 订阅确认超时".into())}
                    if ping{return Err("MQTT 心跳超时".into())}
                    self.control.raw(&[0xc0,0])?;
                    ping=true;
                }
                read=read_packet(&tcp,&mut buf)=>{
                    match read? {
                        Packet::PingResp=>{
                            if ping && diagnostic.awaiting_ack.is_empty() && *attempts > 0 {
                                *attempts=0;
                                self.state.write().await.retry_attempt=0;
                            }
                            ping=false;
                        }
                        Packet::PubAck(ack)=>self.control.ack(ack.pkid),
                        Packet::Disconnect=>return Err("MQTT 代理中断了会话".into()),
                        Packet::SubAck(ack)=>{
                            let Some((_,topic))=diagnostic.awaiting_ack.iter().find(|(id,_)|*id==ack.pkid) else{
                                return Err("MQTT 订阅回执编号无效".into())
                            };
                            match ack.return_codes.as_slice(){
                                [SubscribeReasonCode::Success(QoS::AtMostOnce|QoS::AtLeastOnce)]=>{
                                    self.control.lock().gate.granted.insert(topic.clone());
                                }
                                [SubscribeReasonCode::Failure]=>{},
                                _=>return Err("MQTT 订阅回执级别无效".into())
                            }
                            if diagnostic.suback(ack){self.state.write().await.last_error=diagnostic.warning()}
                        }
                        Packet::Publish(publish)=>{
                            if publish.qos==QoS::AtLeastOnce{
                                buffer.clear();
                                PubAck::new(publish.pkid).write(&mut buffer).map_err(|_|"下行确认失败")?;
                                self.control.raw(&buffer)?;
                            }else if publish.qos!=QoS::AtMostOnce {
                                return Err("下行 QoS 超出协议上限".into());
                            }
                            if publish.retain {
                                diagnostic.forward(publish,&self.state,&self.inbound).await;
                                continue;
                            }
                            // Never renew authorization from retransmissions or
                            // unsolicited messages, even when the topic is valid.
                            let current={
                                let mut handle=self.control.lock();
                                let gate=&mut handle.gate;
                                if publish.dup || !gate.granted.contains(&publish.topic){false}else{
                                    gate.observe(&publish.topic,&publish.payload,Instant::now());
                                    true
                                }
                            };
                            if current {diagnostic.forward(publish,&self.state,&self.inbound).await;}
                            else{self.state.write().await.dropped_inbound+=1;}
                        }
                        _=>return Err("意外的 MQTT 数据包".into()),
                    }
                }
            }
        }
    }
}
