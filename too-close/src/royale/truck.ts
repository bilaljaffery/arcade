import { defineTrait, Reach } from "@spawnite/engine/core";

/** What the room alone keeps of a truck. */
export const TruckTrait = defineTrait(
    "royaleTruck",
    {
        /** The player it belongs to, though that one is away, or "" for a computer driver's. */
        owner: "",
        /** Which nerve a computer driver has in it (bots/think.ts). */
        order: 0,
        /** Whether it is sent less often than a person's (royale.sendsPerSecond). */
        isSentLess: false,
    },
    { reach: Reach.Authority },
);
