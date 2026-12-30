import { describe, expect, it } from "vitest";
import { makeCarState, restControls, slam, stepCar } from "../src/car/drive";

// The game second the room hands to stepCar is rounded to a ten-thousandth.
const clock = (tick: number) => Math.round((tick / 60) * 1e4) / 1e4;
const plan = { seed: 1, storms: [] };

type Side = "slamLeft" | "slamRight";

interface Run {
    /** Sideways speed added on each step, in the slam's own direction. */
    impulses: number[];
    state: ReturnType<typeof makeCarState>;
}

function sideSpeed(state: ReturnType<typeof makeCarState>) {
    const fx = -Math.sin(state.yaw);
    const fz = -Math.cos(state.yaw);
    return state.velocity.x * -fz + state.velocity.z * fx;
}

/** Press a slam on the first step from `startTick`, then step on with no key. */
function slamRun(startTick: number, side: Side, moving: boolean, dt = 1 / 60, ticksPerStep = 1, replayEvery = 0): Run {
    const state = makeCarState(0, 0, 0);
    if (moving) state.velocity.set(0, 0, -20);
    const sign = side === "slamRight" ? 1 : -1;
    const impulses: number[] = [];
    const world = (tick: number) => ({ now: clock(tick), plan, stormSeconds: -1, isHeld: false });
    // Warm up so state.at holds the second of the step before the press.
    for (let k = -5; k < 0; k++) stepCar(state, { ...restControls, throttle: moving ? 1 : 0 }, world(startTick + k * ticksPerStep), dt);
    let saved: ReturnType<typeof makeCarState> | undefined;
    const copy = (s: ReturnType<typeof makeCarState>) => ({ ...s, position: s.position.clone(), velocity: s.velocity.clone() });
    let savedTick = 0;
    for (let i = 0; i < Math.ceil(150 / ticksPerStep); i++) {
        const tick = startTick + i * ticksPerStep;
        if (replayEvery > 0 && i > 0 && i % replayEvery === 0) saved = copy(state), savedTick = tick;
        const before = sideSpeed(state) * sign;
        stepCar(state, { ...restControls, throttle: moving ? 1 : 0, [side]: i === 0 }, world(tick), dt);
        const added = sideSpeed(state) * sign - before;
        if (added > slam.speed * 0.5) impulses.push(added);
        // Prediction replay: go back a few steps and run them again.
        if (saved && i % replayEvery === replayEvery - 1) {
            const back = copy(saved);
            for (let j = savedTick; j <= tick; j += ticksPerStep) {
                const b = sideSpeed(back) * sign;
                stepCar(back, { ...restControls, throttle: moving ? 1 : 0, [side]: j === startTick }, world(j), dt);
                const a = sideSpeed(back) * sign - b;
                if (a > slam.speed * 0.5) impulses.push(-a);
            }
            Object.assign(state, back);
            saved = undefined;
        }
    }
    return { impulses, state };
}

const starts = Array.from({ length: 240 }, (_, i) => 7050000 + i);

for (const side of ["slamLeft", "slamRight"] as Side[]) {
    for (const moving of [false, true]) {
        describe(`${side} ${moving ? "moving" : "standing"}`, () => {
            it("lunges exactly once, to its own side, at the slam speed, from every start tick", () => {
                const bad: string[] = [];
                for (const start of starts) {
                    const { impulses } = slamRun(start, side, moving);
                    if (impulses.length !== 1 || Math.abs(impulses[0] - slam.speed) > 0.2) bad.push(`${start}: ${impulses.map((v) => v.toFixed(2)).join(",") || "none"}`);
                }
                expect(bad).toEqual([]);
            });
        });
    }
}

describe("varied step sizes", () => {
    for (const [dt, per] of [[1 / 120, 0.5], [1 / 30, 2], [1 / 20, 3]] as const) {
        it(`lunges exactly once at a step of ${per} ticks`, () => {
            const bad: string[] = [];
            for (const start of starts.slice(0, 120)) {
                for (const side of ["slamLeft", "slamRight"] as Side[]) {
                    const { impulses } = slamRun(start, side, true, dt, per);
                    if (impulses.length !== 1) bad.push(`${start} ${side}: ${impulses.length}`);
                }
            }
            expect(bad).toEqual([]);
        });
    }
});

describe("prediction replay", () => {
    it("lunges exactly once when earlier steps are run again", () => {
        const bad: string[] = [];
        for (const start of starts) {
            for (const side of ["slamLeft", "slamRight"] as Side[]) {
                const { impulses } = slamRun(start, side, true, 1 / 60, 1, 7);
                const forward = impulses.filter((v) => v > 0).length;
                if (forward !== 1) bad.push(`${start} ${side}: ${forward}`);
            }
        }
        expect(bad).toEqual([]);
    });
});
