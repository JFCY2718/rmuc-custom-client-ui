import { Aedes } from "aedes";
import net from "node:net";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import protobuf from "protobufjs";

const {values} = parseArgs({options:{
  port:{type:"string",default:"1883"}, robot:{type:"string",default:"1"},
  team:{type:"string",default:"red"}, duration:{type:"string",default:"0"},
  ack:{type:"string",default:"success"}, "malformed-every":{type:"string",default:"0"},
  "pause-after":{type:"string",default:"0"}, help:{type:"boolean",default:false}
}});
if (values.help) {
  console.log("Local MQTT broker + V2 Protobuf simulator.\n--port 1883 --robot 1 --team red|blue --duration 0\n--ack success|reject|drop --malformed-every N --pause-after SECONDS\nBind: 127.0.0.1 only. Ctrl+C stops.");
  process.exit(0);
}
const port=Number(values.port), robot=Number(values.robot), duration=Number(values.duration), badEvery=Number(values["malformed-every"]), pauseAfter=Number(values["pause-after"]);
if (!Number.isInteger(port)||port<1||port>65535||![1,2,3,4,5,6,7].includes(robot)||!["red","blue"].includes(values.team)||!["success","reject","drop"].includes(values.ack)||![duration,badEvery,pauseAfter].every(n=>Number.isFinite(n)&&n>=0)) throw new Error("Invalid simulator arguments; use --help");
const root=protobuf.parse(readFileSync(new URL("../src/protocol/protobuf/schema-draft/official-v2/rmuc_official_v2.proto",import.meta.url),"utf8"),{keepCase:true}).root;
const broker=await Aedes.createBroker();
const server=net.createServer(broker.handle);
const sockets=new Set();
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket));});
server.on("error",error=>{console.error("MQTT broker: "+error.message);process.exitCode=1;shutdown();});
broker.on("clientError",(_client,error)=>console.error("MQTT client: "+error.message));
const publish=(topic,value)=>{
  const type=root.lookupType("rmuc.official_v2."+topic);
  const error=type.verify(value); if(error) throw new Error(topic+": "+error);
  broker.publish({cmd:"publish",topic,payload:Buffer.from(type.encode(type.create(value)).finish()),qos:1,retain:false},error=>{if(error)console.error(error.message);});
};
broker.on("publish",(packet,client)=>{
  if(!client || packet.topic!=="SentryCtrlCommand") return;
  try {
    const command=root.lookupType("rmuc.official_v2.SentryCtrlCommand").decode(packet.payload).toJSON();
    console.log("COMMAND "+JSON.stringify(command));
    if(values.ack==="drop")return;
    publish("SentryCtrlResult",{command_id:command.command_id,result_code:values.ack==="reject"?1:0});
  } catch(error){console.error("Command rejected: "+error.message);}
});
let tick=0, timer, closing=false;
const id=values.team==="blue"?robot+100:robot;
function step(){
  tick++;
  const elapsed=tick/10;
  if(pauseAfter && elapsed>=pauseAfter)return;
  if(tick%2===0)publish("GameStatus",{current_round:1,total_rounds:3,current_stage:4,stage_countdown_sec:Math.max(0,420-Math.floor(elapsed)),stage_elapsed_sec:Math.floor(elapsed),game_result:255,end_reason:255,is_paused:false});
  if(tick%10===1){
    publish("RobotStaticStatus",{robot_id:id,connection_state:1,field_state:0,alive_state:1,level:2,max_health:500,max_heat:120,max_power:80});
    publish("GlobalUnitStatus",{base_health:1450,enemy_base_health:1234,outpost_health:700,enemy_outpost_health:650,robot_health:[480,450,400,350,600,470,440,390,340,590]});
    publish("GlobalLogisticsStatus",{remaining_economy:250,total_economy_obtained:500,tech_level:2});
    publish("SentryStatusSync",{posture_id:2,is_weakened:false,is_powered:true});
    publish("AirSupportStatusSync",{airsupport_status:0,left_time:30,cost_coins:0,is_being_targeted:0,shooter_status:1});
  }
  publish("RobotDynamicStatus",{current_health:480,current_heat:Math.floor(elapsed*5)%110,remaining_ammo:97,current_chassis_energy:80,is_out_of_combat:false});
  publish("RobotPosition",{robot_id:id,x:14+Math.sin(elapsed/5)*5,y:7.5+Math.cos(elapsed/5)*3,yaw:elapsed*12%360});
  if(badEvery && tick%badEvery===0)broker.publish({cmd:"publish",topic:"RobotDynamicStatus",payload:Buffer.from([0xff]),qos:1,retain:false},()=>{});
}
function shutdown(){
  if(closing)return;closing=true;clearInterval(timer);
  for(const socket of sockets)socket.destroy();
  server.close();broker.close(()=>{});
}
process.on("SIGINT",shutdown);process.on("SIGTERM",shutdown);
server.listen(port,"127.0.0.1",()=>{
  console.log("READY mqtt://127.0.0.1:"+port+" V2 protobuf, team="+values.team+", robot="+id+", ack="+values.ack);
  step();timer=setInterval(step,100);
  if(duration)setTimeout(shutdown,duration*1000).unref();
});
