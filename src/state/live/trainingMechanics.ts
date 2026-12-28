/** RMUC 2027 rules §§5.3, 5.4, 5.7.2–3. All clocks use elapsed rehearsal milliseconds. */
export const baseHpAt = (time: number) => (time < 230000 ? 10000 : 8720);
export const logisticsAt = (time: number) => 1 - (10000 - baseHpAt(time)) / 20000;
export const progressRequired = (at: number, previousPaid = 0) =>
  Math.round((10 + at / 10000 + 20 * previousPaid) / logisticsAt(at));

export type Posture = {
  id: number;
  since: number;
  powered: boolean;
  total: number[];
  powerUsed: number[];
};
const opening: Posture = {
  id: 3,
  since: 0,
  powered: false,
  total: [0, 0, 0],
  powerUsed: [0, 0, 0],
};
export function postureAt(at: number, saved: Posture = opening) {
  const elapsed = Math.max(0, at - saved.since);
  const i = saved.id - 1;
  const powered = saved.powered && saved.powerUsed[i] + elapsed < 15000;
  return {
    posture_id: saved.id,
    is_powered: powered,
    is_weakened: !powered && saved.total[i] + elapsed > 180000,
  };
}
export function changePosture(at: number, cmd: number, saved?: Posture): Posture {
  const last = saved ?? opening;
  const elapsed = at - last.since;
  if (saved && elapsed < 5000)
    throw new Error("姿态切换冷却中 · 还需 " + Math.ceil((5000 - elapsed) / 1000) + " 秒");
  const total = last.total.slice(),
    powerUsed = last.powerUsed.slice();
  const i = last.id - 1;
  total[i] += elapsed;
  if (last.powered) powerUsed[i] = Math.min(15000, powerUsed[i] + elapsed);
  const id = ((cmd - 7) % 3) + 1;
  const powered = cmd >= 10;
  if (powered && powerUsed[id - 1] >= 15000) throw new Error("本局该姿态的 15 秒强化时间已用完");
  return { id, since: at, powered, total, powerUsed };
}

export type DartExercise = {
  target: number;
  opened?: number;
  closed?: number;
  uses: number;
  fired: number;
};
export function dartAt(at: number, saved?: DartExercise) {
  const elapsed = saved?.opened !== undefined ? at - saved.opened : Infinity;
  return { target_id: saved?.target ?? 1, open: elapsed >= 37000 ? 0 : elapsed >= 7000 ? 2 : 1 };
}
export function controlDart(
  at: number,
  d: Record<string, unknown>,
  saved?: DartExercise
): DartExercise {
  const current = dartAt(at, saved);
  const next: DartExercise = { target: current.target_id, uses: 0, fired: 0, ...saved };
  if (!current.open && next.opened !== undefined) {
    next.closed = next.opened + 37000;
    delete next.opened;
  }
  const target = Number(d.target_id ?? next.target);
  if (current.open && target !== next.target) throw new Error("演练中请在开门前确定目标");
  next.target = target;
  if (d.launch_confirm === true) {
    if (current.open !== 2 || d.open === false) throw new Error("闸门尚未完全开启");
    if (next.fired >= 4) throw new Error("本局 4 枚飞镖已用完");
    next.fired++;
    return next;
  }
  if (d.open === true && !current.open) {
    const available = (at >= 30000 ? 1 : 0) + (at >= 240000 ? 1 : 0);
    if (next.uses >= available) throw new Error("暂无开门机会 · 比赛第 30 秒和第 4 分钟各增加一次");
    if (next.closed !== undefined && at - next.closed < 15000)
      throw new Error("闸门冷却中 · 关闭后需等待 15 秒");
    next.opened = at;
    next.uses++;
  } else if (d.open === false && current.open) {
    next.closed = at;
    delete next.opened;
  }
  return next;
}

export type AssemblyRun = { level: number; start: number };
export type AssemblyProgress = { active?: AssemblyRun; completed: AssemblyRun[] };
// The canned run completes its own stages at these times, unless the operator got there first.
const scripted = [
  { level: 1, start: 19000 },
  { level: 2, start: 124000 },
  { level: 3, start: 250000 },
];
export function achieved(at: number, progress?: AssemblyProgress) {
  let highest = 0;
  for (const item of scripted) if (item.start <= at) highest = item.level;
  for (const item of progress?.completed ?? [])
    if (item.start <= at) highest = Math.max(highest, item.level);
  return highest;
}
export function coreAt(at: number, progress?: AssemblyProgress) {
  const reached = achieved(at, progress);
  const maximum = Math.min(Math.floor(at / 60000) + 1, reached + 1, 4);
  const run = progress?.active;
  const elapsed = run ? at - run.start : 0;
  const expired = run?.level === 4 && elapsed >= 47000;
  const automatic = !progress && at >= 225000 && at < 250000;
  // Movement and insertion are synthetic drill cues. Four seconds per step after arrival.
  const moving = !!run && !expired && elapsed < 2000;
  const ready = !!run && !expired && !moving;
  const countdown = run?.level === 4 && ready ? Math.ceil((47000 - elapsed) / 1000) : undefined;
  return {
    maximum_difficulty_level: maximum,
    basic_state: moving ? 2 : ready || automatic ? 3 : 1,
    putin_state: (automatic ? at >= 229000 : ready && elapsed >= 6000) ? 1 : 0,
    move_state: (automatic ? at >= 238000 : ready && elapsed >= 10000) ? 1 : 0,
    rotate_state: (automatic ? at >= 246000 : ready && elapsed >= 14000) ? 1 : 0,
    ...(maximum === 4 ? { enemy_core_status: 0 } : {}),
    ...(countdown !== undefined ? { remain_time_all: countdown } : {}),
  };
}
export function changeAssembly(
  at: number,
  d: Record<string, unknown>,
  progress?: AssemblyProgress
): AssemblyProgress {
  const completed = progress?.completed ?? [];
  const active = progress?.active;
  const state = coreAt(at, progress);
  if (d.operation === 2) return { completed };
  const level = Number(d.difficulty);
  if (d.operation === 0) {
    if (active && state.basic_state !== 1) throw new Error("请先确认或取消当前装配");
    if (level > state.maximum_difficulty_level) throw new Error("未满足上一等级或比赛时间要求");
    if (level === 4 && achieved(at, progress) === 4) throw new Error("四级装配每局限一次");
    return { completed, active: { level, start: at } };
  }
  if (!active || active.level !== level || state.basic_state === 1)
    throw new Error("请先开始对应难度的装配，四级装配到位后限时 45 秒");
  if (!state.rotate_state) throw new Error("演练装配尚未就绪 · 请等待放入、平移和旋转完成");
  return { completed: [...completed, { level, start: at }] };
}

export function postureHint(at: number, pose?: Posture) {
  const current = pose ?? opening;
  const elapsed = at - current.since;
  const limits = current.powerUsed.map((n, i) =>
    Math.max(
      0,
      Math.ceil((15000 - n - (current.powered && current.id === i + 1 ? elapsed : 0)) / 1000)
    )
  );
  return { cooldown: pose ? Math.max(0, Math.ceil((5000 - elapsed) / 1000)) : 0, limits };
}
export function dartHint(at: number, saved?: DartExercise) {
  const gate = dartAt(at, saved);
  const opened = saved?.opened;
  const end = gate.open === 1 ? 7000 : 37000;
  const seconds = opened !== undefined && gate.open ? Math.ceil((opened + end - at) / 1000) : 0;
  const closed = saved?.closed ?? (opened !== undefined ? opened + 37000 : undefined);
  const cooldown =
    !gate.open && closed !== undefined ? Math.max(0, Math.ceil((closed + 15000 - at) / 1000)) : 0;
  const available = (at >= 30000 ? 1 : 0) + (at >= 240000 ? 1 : 0) - (saved?.uses ?? 0);
  return { available, remaining: 4 - (saved?.fired ?? 0), seconds, cooldown };
}
