import { royale } from "../royale/numbers";
import { readGoOn } from "../royale/rules";

export interface Finish {
    /** The round reached, from zero. */
    round: number;
    /** Among all trucks that started. */
    place: number;
    trucks: number;
}

//  A room can deal a different number of trucks for a recording or a test.
const at = (trucks: number) => `too-close-best-${trucks}`;
const onPage = new Map<number, Finish>();

export function isFinish(value: unknown, trucks: number): value is Finish {
    if (!value || typeof value !== "object" || !("round" in value && "place" in value && "trucks" in value) || value.trucks !== trucks) return false;
    const { round, place } = value;
    if (typeof round !== "number" || !Number.isInteger(round) || round < 0 || round >= royale.storms.length) return false;
    const onAStorm = trucks / royale.storms[0]!;
    const began = round === 0 ? trucks : readGoOn(round - 1, onAStorm);
    const through = round === royale.storms.length - 1 ? 0 : readGoOn(round, onAStorm);
    return typeof place === "number" && Number.isInteger(place) && place > through && place <= began;
}

const beats = (a: Finish, b: Finish) => a.round > b.round || (a.round === b.round && a.place < b.place);

function readStore(trucks: number) {
    let text;
    try {
        text = localStorage.getItem(at(trucks));
    } catch {
        //  A blocked read might hide a better finish. Leave that record alone.
        return { best: onPage.get(trucks), canWrite: false };
    }
    const best = onPage.get(trucks);
    try {
        const kept: unknown = JSON.parse(text ?? "null");
        if (isFinish(kept, trucks) && (!best || beats(kept, best))) return { best: kept, canWrite: true };
    } catch {
        //  Nothing this game wrote.
    }
    return { best, canWrite: true };
}

export const readKeptBest = (trucks: number) => readStore(trucks).best;

export function keepBest(finish: Finish) {
    const { best, canWrite } = readStore(finish.trucks);
    if (best && !beats(finish, best)) return { best, isNew: false };
    onPage.set(finish.trucks, finish);
    try {
        if (canWrite) localStorage.setItem(at(finish.trucks), JSON.stringify(finish));
    } catch {
        //  This page still knows it.
    }
    return { best: finish, isNew: !!best };
}
