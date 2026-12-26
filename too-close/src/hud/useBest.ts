import { useLayoutEffect, useRef, useState } from "react";
import { isMatchOn, RoundPhase, type readMyStanding, type readRound } from "../round/roundRecord";
import { royale } from "../royale/numbers";
import { readLegs } from "../royale/rules";
import { isFinish, keepBest, type Finish } from "./keptBest";

type Round = Pick<NonNullable<ReturnType<typeof readRound>>, "line" | "mode" | "phase" | "onAStorm" | "leg" | "startedAt">;
type Mine = Pick<NonNullable<ReturnType<typeof readMyStanding>>, "isPerson" | "isOut" | "outAfter" | "overall" | "place">;
interface Run {
    startedAt: number;
    finish: Finish | null;
}

const lastLeg = readLegs().length - 1;

export function readRunOf(round: Round, mine: Mine): Run | null {
    if (!isMatchOn(round) || (round.phase !== RoundPhase.Storm && round.phase !== RoundPhase.Over) || !mine.isPerson) return null;
    if (mine.isOut && mine.outAfter < 0) return null;
    const trucks = round.onAStorm * royale.storms[0]!;
    if (!mine.isOut && (round.leg !== lastLeg || mine.place === 0)) return { startedAt: round.startedAt, finish: null };
    const finish = mine.isOut ? { round: mine.outAfter, place: mine.overall, trucks } : { round: royale.storms.length - 1, place: mine.place, trucks };
    return isFinish(finish, trucks) ? { startedAt: round.startedAt, finish } : null;
}

/** "New best!" from the cut through the final board, once the driver has passed the first cut: nobody cheers a better
 *  place among the first trucks out. A page that opens on a result has only watched, so it says nothing. */
export function useBest(run: Run | null) {
    const previous = useRef<Run | null>(null);
    const [line, setLine] = useState("");
    useLayoutEffect(() => {
        const last = previous.current;
        previous.current = run;
        // A hidden page can miss a whole private match, even one that ends in the same place.
        if (!run?.finish || last?.startedAt !== run.startedAt) {
            setLine("");
        } else if (!last.finish) {
            const { isNew } = keepBest(run.finish);
            setLine(isNew && run.finish.round > 0 ? "New best!" : "");
        }
    }, [run]);
    return line;
}
