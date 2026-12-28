const limits = {
  health: [0, 500],
  heat: [0, 1000],
  ammo: [0, 10000],
  economy: [0, 1000000],
  stage: [0, 5],
  malformedEvery: [0, 1000000],
};

export function createControlState({ ack = "success", malformedEvery = 0 } = {}) {
  const defaults = {
    health: 480,
    heat: null,
    ammo: 97,
    economy: 250,
    stage: 4,
    paused: false,
    ack,
    malformedEvery,
  };
  let state = { ...defaults };
  return {
    snapshot: () => ({ ...state }),
    reset: () => ((state = { ...defaults }), { ...state }),
    update(patch) {
      if (!patch || typeof patch !== "object" || Array.isArray(patch))
        throw new Error("Expected a JSON object");
      for (const [key, value] of Object.entries(patch)) {
        if (key === "heat" && value === null) continue;
        if (Object.hasOwn(limits, key)) {
          const [min, max] = limits[key];
          if (!Number.isInteger(value) || value < min || value > max)
            throw new Error(`Invalid ${key}: expected integer ${min}..${max}`);
        } else if (key === "paused") {
          if (typeof value !== "boolean") throw new Error("paused must be boolean");
        } else if (key === "ack") {
          if (!["success", "reject", "drop"].includes(value)) throw new Error("Invalid ack");
        } else throw new Error(`Unknown field: ${key}`);
      }
      state = { ...state, ...patch };
      return { ...state };
    },
  };
}

// V2 order is own 1,2,3,4,7 followed by opponent 1,2,3,4,7 (not red then blue).
export function robotHealths(robot, health) {
  const result = [480, 450, 400, 350, 600, 470, 440, 390, 340, 590];
  const index = [1, 2, 3, 4, 7].indexOf(robot);
  if (index >= 0) result[index] = health;
  return result;
}
