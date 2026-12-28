import { Vector3 } from "three";
import type { CarState, Controls } from "./drive";
import { CarMode, slam, liftRadius, letGoSeconds } from "./physics";
import { readHeight } from "../world/land";

// Pure helpers for the slam state machine and lift entry/exit.
// The tick still owns integration; these only decide the discrete transitions
// and the one-shot velocity impulses so room and page stay in agreement.

export interface SlamIntent {
    /** Seconds since the last slam press, or large if none. */
    since: number;
    /** True when the driver is asking for a new slam this frame. */
    wants: boolean;
    side: -1 | 1 | 0;
    isGrounded: boolean;
    isHeld: boolean;
}

/** Start a slam if the cooldown and grounded conditions allow. Mutates state. */
export function tryStartSlam(state: CarState, intent: SlamIntent, now: number): void {
    if (intent.wants && intent.since > slam.cooldown && intent.isGrounded && !intent.isHeld) {
        state.slamAt = now;
        state.slamSide = intent.side;
        state.slamLanded = false;
    }
}

/** Apply the wind-up sideways impulse and the miss-loose if the lunge ends without a land. */
export function stepSlamAge(
    state: CarState,
    now: number,
    seconds: number,
    right: Vector3,
    velocity: Vector3,
): void {
    if (state.slamAt < 0) return;
    const age = now - state.slamAt;
    const was = age - seconds;
    if (was < slam.windUp && age >= slam.windUp) {
        velocity.addScaledVector(right, state.slamSide * slam.speed);
    }
    const end = slam.windUp + slam.lunge;
    if (was < end && age >= end && !state.slamLanded) {
        state.loose = Math.max(state.loose, slam.missLoose);
    }
}

export interface LiftCandidate {
    index: number;
    x: number;
    z: number;
    isUp: boolean;
    isJoined: boolean;
    leanX?: number;
    leanZ?: number;
}

/** Return the storm index that should lift the car this frame, or -1. */
export function findLiftStorm(
    position: Vector3,
    storms: readonly LiftCandidate[],
    isStormy: boolean,
    isHeld: boolean,
): number {
    if (!isStormy || isHeld) return -1;
    for (const [index, storm] of storms.entries()) {
        if (!storm.isUp) continue;
        const dx = storm.x - position.x;
        const dz = storm.z - position.z;
        const distance = Math.sqrt(dx * dx + dz * dz) || 1;
        if (distance < liftRadius && position.y - readHeight(position.x, position.z) < 12) {
            return index;
        }
    }
    return -1;
}

/** Enter Lifted mode. Clears slam and loose. */
export function enterLifted(state: CarState, stormIndex: number, now: number, dx: number, dz: number, distance: number): void {
    state.mode = CarMode.Lifted;
    state.modeAt = now;
    state.liftStorm = stormIndex;
    state.liftAngle = Math.atan2(-dz, -dx);
    state.liftRadius = distance;
    state.slamAt = -1;
    state.rolls = 0;
    state.loose = 0;
}

/** True when the lifted car should be flung this frame. */
export function shouldLetGo(
    held: number,
    isLost: boolean,
    input: Controls,
    stormSeconds: number,
): boolean {
    if (isLost) return true;
    if (held < 1.9 && stormSeconds >= 0) {
        return held > letGoSeconds && (input.boost || input.drift || input.slamLeft || input.slamRight);
    }
    return true;
}
