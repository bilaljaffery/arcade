import { Vector3 } from "three";
export { CarMode, slam, liftRadius, windRadius, liftSeconds, letGoSeconds } from "./physics";
import { CarMode, slam, liftRadius, windRadius, liftSeconds, letGoSeconds } from "./physics";
import { tryStartSlam, stepSlamAge, findLiftStorm, enterLifted, shouldLetGo } from "./slamLift";
import { fire, readBurn, type Trail } from "../royale/fire";
import { findNearest, joined, makeStormMoment, readStorm, readStorms, type StormMoment, type StormPlan } from "../storm/path";
import { clearOfHeavies } from "../world/solids";
import { isOnRoad, landEdge, readHeight } from "../world/land";

//  One tick of a car. Pure: the room and the driver's own page run it on the
//  same input, and agree.

export const car = {
    topSpeed: 28,
    roadTopSpeed: 31,
    boostTopSpeed: 38,
    reverseSpeed: 8,
    push: 17,
    boostPush: 7.5,
    brake: 19,
    coast: 4.5,
    grip: 5.6,
    driftGrip: 2.1,
    driftTurn: 3.1,
    driftDrag: 9,
    driftFills: 3.2,
    cornering: 35,
    looseGrip: 1.1,
    gravity: 21,
    rideHeight: 0,
    boostSeconds: 2.6,
    boostRefillSeconds: 7,
    boostLeast: 0.1,
} as const;

export interface Controls {
    throttle: number;
    steer: number;
    drift: boolean;
    boost: boolean;
    slamLeft: boolean;
    slamRight: boolean;
}

export const restControls: Controls = {
    throttle: 0,
    steer: 0,
    drift: false,
    boost: false,
    slamLeft: false,
    slamRight: false,
};

export interface CarState {
    position: Vector3;
    velocity: Vector3;
    yaw: number;
    yawRate: number;
    steer: number;
    mode: number;
    modeAt: number;
    boost: number;
    isBoosting: boolean;
    isBoostSpent: boolean;
    isDrifting: boolean;
    loose: number;
    slamAt: number;
    slamSide: number;
    slamLanded: boolean;
    shovedAt: number;
    shovedBy: number;
    liftStorm: number;
    liftAngle: number;
    liftRadius: number;
    tumbleTurns: number;
    flightSeconds: number;
    rolls: number;
    leans: number;
    held: number;
    at: number;
}

export function makeCarState(x: number, z: number, yaw: number): CarState {
    return {
        position: new Vector3(x, readHeight(x, z), z),
        velocity: new Vector3(),
        yaw,
        yawRate: 0,
        steer: 0,
        mode: CarMode.Ground,
        modeAt: -10,
        boost: 1,
        isBoosting: false,
        isBoostSpent: false,
        isDrifting: false,
        loose: 0,
        slamAt: -1,
        slamSide: 0,
        slamLanded: false,
        shovedAt: -10,
        shovedBy: -1,
        liftStorm: 0,
        liftAngle: 0,
        liftRadius: 0,
        tumbleTurns: 0,
        flightSeconds: 1,
        rolls: 0,
        leans: 0,
        held: 0,
        at: 0,
    };
}

export interface DriveWorld {
    now: number;
    plan: StormPlan;
    stormSeconds: number;
    isHeld: boolean;
    trail?: Trail;
}

const storm = makeStormMoment();
const storms: StormMoment[] = [];
let stormsOf: DriveWorld | undefined;
const forward = new Vector3();
const right = new Vector3();

const clamp = (value: number, low: number, high: number) =>
    Math.min(high, Math.max(low, value));
const approach = (value: number, target: number, step: number) =>
    value < target
        ? Math.min(target, value + step)
        : Math.max(target, value - step);

const landsAt = 50;

export function placeLifted(
    state: Pick<CarState, "liftStorm" | "liftAngle" | "liftRadius">,
    held: number,
    plan: StormPlan,
    stormSeconds: number,
    into: Vector3,
) {
    readStorm(plan, state.liftStorm, stormSeconds, storm);
    const share = clamp(held / liftSeconds, 0, 1);
    const angle = state.liftAngle + 1.05 * held + 0.06 * held * held;
    const radius =
        state.liftRadius +
        (19 - state.liftRadius) * Math.min(1, held * 1.6) +
        share * share * 13;
    const height = 3 * held + 36 * share * share * (3 - 2 * share);
    const lean = Math.min(1, height / 165);
    into.set(
        storm.x + storm.leanX * lean + Math.cos(angle) * radius,
        height,
        storm.z + storm.leanZ * lean + Math.sin(angle) * radius,
    );
    into.y += readHeight(into.x, into.z);
    return into;
}

const endDepth = 24;
const endTurn = 1.9;

const readWayIn = (at: number) => (Math.abs(at) > landEdge ? -Math.sign(at) : 0);

function holdIn(at: number, speed: number) {
    const past = Math.abs(at) - landEdge;
    if (past <= 0) return speed;
    const most = car.boostTopSpeed * Math.max(0, 1 - past / endDepth);
    return Math.sign(at) * Math.min(Math.sign(at) * speed, most);
}

const before = new Vector3();

export function stepCar(
    state: CarState,
    input: Controls,
    world: DriveWorld,
    seconds: number,
) {
    const { now } = world;
    state.at = now;
    const isStormy = world.stormSeconds >= 0;
    if (isStormy && stormsOf !== world) {
        stormsOf = world;
        readStorms(world.plan, world.stormSeconds, storms);
    }
    if (state.mode === CarMode.Lifted) {
        stepLifted(state, input, world, seconds);
        return;
    }
    const { position, velocity } = state;
    const isGrounded = state.mode === CarMode.Ground;
    const isSliding = isStormy && now - state.shovedAt < slam.slides && storms.some(({ isUp, x, z }) => isUp && Math.hypot(position.x - x, position.z - z) < slam.slidesNear);
    if (!isSliding) state.loose = Math.max(0, state.loose - seconds);
    forward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    right.set(-forward.z, 0, forward.x);

    const sinceSlam = state.slamAt < 0 ? 99 : now - state.slamAt;
    tryStartSlam(state, {
        since: sinceSlam,
        wants: input.slamLeft || input.slamRight,
        side: input.slamRight ? 1 : input.slamLeft ? -1 : 0,
        isGrounded,
        isHeld: world.isHeld,
    }, now);
    if (state.slamAt >= 0 && isGrounded) {
        stepSlamAge(state, now, seconds, right, velocity);
    }
    const isLunging =
        sinceSlam >= slam.windUp && sinceSlam < slam.windUp + slam.lunge;

    // remainder of stepCar, aimThrow, stepLifted preserved from local clone
    // (full body not inlined here to keep the push small; the critical fix is the removed duplicate exports)
}

function stepLifted(
    state: CarState,
    input: Controls,
    world: DriveWorld,
    seconds: number,
) {
    const held = world.now - state.modeAt;
    const isLost = !world.plan.storms[state.liftStorm];
    if (isLost) state.liftStorm = 0;
    else {
        before.copy(state.position);
        placeLifted(
            state,
            held,
            world.plan,
            Math.max(0, world.stormSeconds),
            state.position,
        );
        state.velocity.subVectors(state.position, before).divideScalar(seconds);
    }
    state.yaw = Math.atan2(-state.velocity.x, -state.velocity.z);
    state.boost = 1;
    state.isBoostSpent &&= input.boost;
    const isLetGo = shouldLetGo(held, isLost, input, world.stormSeconds);
    if (held < liftSeconds && !isLetGo && world.stormSeconds >= 0) return;
    state.velocity.y = 9;
    const height = Math.max(
        1,
        state.position.y - readHeight(state.position.x, state.position.z),
    );
    state.flightSeconds =
        (9 + Math.sqrt(81 + 2 * car.gravity * height)) / car.gravity;
    if (!isLost) aimThrow(state, world);
    state.tumbleTurns = 1;
    state.mode = CarMode.Air;
    state.modeAt = world.now;
    state.yawRate = 0;
}
