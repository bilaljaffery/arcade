// @vitest-environment node
import { expect, it } from "vitest";
import { Vector3 } from "three";
import { makeCarState, CarMode, slam } from "../src/car/drive";
import { tryStartSlam, stepSlamAge, enterLifted, shouldLetGo } from "../src/car/slamLift";

it("starts a slam only when grounded, not held, and off cooldown", () => {
    const state = makeCarState(0, 0, 0);
    const now = 10;
    tryStartSlam(state, { since: 99, wants: true, side: 1, isGrounded: true, isHeld: false }, now);
    expect(state.slamAt).toBe(now);
    expect(state.slamSide).toBe(1);
    expect(state.slamLanded).toBe(false);

    // cooldown blocks
    state.slamAt = now - 1;
    tryStartSlam(state, { since: 1, wants: true, side: -1, isGrounded: true, isHeld: false }, now + 1);
    expect(state.slamAt).toBe(now - 1);
    expect(state.slamSide).toBe(1);
});

it("applies the sideways impulse exactly at wind-up and sets miss-loose if no land", () => {
    const state = makeCarState(0, 0, 0);
    state.slamAt = 0;
    state.slamSide = 1;
    const velocity = new Vector3();
    const right = new Vector3(1, 0, 0);
    // cross the wind-up
    stepSlamAge(state, slam.windUp, 0.016, right, velocity);
    expect(velocity.x).toBeCloseTo(slam.speed);
    // cross the lunge end without land
    state.slamLanded = false;
    stepSlamAge(state, slam.windUp + slam.lunge, 0.016, right, velocity);
    expect(state.loose).toBe(slam.missLoose);
});

it("enterLifted clears slam and sets angle/radius", () => {
    const state = makeCarState(0, 0, 0);
    state.slamAt = 5;
    state.loose = 1;
    enterLifted(state, 2, 10, 5, 12, 13);
    expect(state.mode).toBe(CarMode.Lifted);
    expect(state.liftStorm).toBe(2);
    expect(state.slamAt).toBe(-1);
    expect(state.loose).toBe(0);
    expect(state.liftRadius).toBe(13);
});

it("shouldLetGo respects the hold window and the early release inputs", () => {
    expect(shouldLetGo(0.5, false, { throttle: 0, steer: 0, drift: false, boost: false, slamLeft: false, slamRight: false }, 10)).toBe(false);
    expect(shouldLetGo(0.8, false, { throttle: 0, steer: 0, drift: true, boost: false, slamLeft: false, slamRight: false }, 10)).toBe(true);
    expect(shouldLetGo(2.0, false, { throttle: 0, steer: 0, drift: false, boost: false, slamLeft: false, slamRight: false }, 10)).toBe(true);
    expect(shouldLetGo(0.5, true, { throttle: 0, steer: 0, drift: false, boost: false, slamLeft: false, slamRight: false }, 10)).toBe(true);
});
