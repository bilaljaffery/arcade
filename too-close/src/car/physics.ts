// Shared physics constants and mode enum so slam/lift helpers and the tick
// can both import them without a cycle.

export enum CarMode {
    Ground = 0,
    Air = 1,
    /** Carried round by the funnel. */
    Lifted = 2,
}

export const liftRadius = 22;
export const windRadius = 92;
export const liftSeconds = 1.9;
export const letGoSeconds = 0.7;

export const slam = {
    windUp: 0.95,
    lunge: 0.3,
    closing: 0.14,
    speed: 15,
    cooldown: 3.6,
    along: 3.4,
    across: 3.7,
    pass: 8,
    counterShove: 13,
    counterHop: 10.4,
    missLoose: 0.9,
    shove: 21,
    hop: 4.6,
    spin: 1.6,
    shoveLoose: 0.95,
    slides: 1.5,
    slidesNear: 31,
} as const;
