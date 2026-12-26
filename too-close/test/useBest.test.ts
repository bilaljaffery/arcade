import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { keepBest, readKeptBest } from "../src/hud/keptBest";
import { readRunOf, useBest } from "../src/hud/useBest";
import { Line, Mode, RoundPhase } from "../src/round/roundRecord";

afterEach(cleanup);

const round = { line: Line.Off, mode: Mode.Royale, phase: RoundPhase.Storm, onAStorm: 8, leg: 0, startedAt: 5 };
const mine = { isPerson: true, isOut: false, outAfter: -1, overall: 0, place: 0 };
const cut = { ...round, leg: 1 };
const out = { ...mine, isOut: true, outAfter: 0, overall: 19, place: 5 };
const final = { ...round, leg: 4 };

it("takes overall place at elimination, even after the other trucks reach the final", () => {
    const run = { startedAt: 5, finish: { round: 0, place: 19, trucks: 32 } };
    expect(readRunOf(cut, out)).toEqual(run);
    expect(readRunOf(final, out)).toEqual(run);
});

it("ignores qualifying places and takes the final's place over the last cut's rank", () => {
    expect(readRunOf(cut, { ...mine, overall: 11, place: 3 })).toEqual({ startedAt: 5, finish: null });
    expect(readRunOf(final, { ...mine, overall: 7 })).toEqual({ startedAt: 5, finish: null });
    expect(readRunOf(final, { ...mine, overall: 7, place: 2 })).toEqual({ startedAt: 5, finish: { round: 2, place: 2, trucks: 32 } });
});

it("takes nothing from Chase, the lobby, a spectator or a computer truck", () => {
    expect(readRunOf({ ...cut, mode: Mode.Chase }, out)).toBeNull();
    expect(readRunOf({ ...cut, line: Line.Waiting }, out)).toBeNull();
    expect(readRunOf({ ...cut, phase: RoundPhase.Ready }, out)).toBeNull();
    expect(readRunOf(cut, { ...mine, isOut: true })).toBeNull();
    expect(readRunOf(cut, { ...out, isPerson: false })).toBeNull();
});

it("counts only a finish this page drove to and keeps the same message through the board", () => {
    const page = renderHook(useBest, { initialProps: readRunOf(cut, out) });
    expect(page.result.current).toBe("");
    expect(readKeptBest(32)).toBeUndefined();
    page.rerender(readRunOf(round, mine));
    page.rerender(null);
    page.rerender(readRunOf(cut, out));
    expect(readKeptBest(32)).toBeUndefined();
    page.rerender(readRunOf(round, mine));
    page.rerender(readRunOf(cut, out));
    const first = page.result.current;
    page.rerender(readRunOf(round, mine));
    page.rerender(readRunOf(cut, out));
    expect([first, page.result.current]).toEqual(["", ""]);
    expect(readKeptBest(32)).toEqual({ round: 0, place: 19, trucks: 32 });
    page.rerender(readRunOf(round, mine));
    expect(page.result.current).toBe("");
    const fifth = { ...mine, place: 5, overall: 7 };
    page.rerender(readRunOf(final, fifth));
    expect(page.result.current).toBe("New best!");
    page.rerender(readRunOf({ ...final, phase: RoundPhase.Over }, fifth));
    expect(page.result.current).toBe("New best!");
    page.rerender(readRunOf(round, mine));
    expect(page.result.current).toBe("");
    page.rerender(readRunOf(cut, out));
    expect(page.result.current).toBe("");
});

it("drops the line when a hidden page returns to another match's finish, even at the same place", () => {
    const start = { ...round, onAStorm: 4 };
    const result = { ...start, leg: 1 };
    const seventh = { ...out, outAfter: 1, overall: 7 };
    keepBest({ round: 1, place: 8, trucks: 16 });
    const page = renderHook(useBest, { initialProps: readRunOf(start, mine) });
    page.rerender(readRunOf(result, seventh));
    expect(page.result.current).toBe("New best!");
    page.rerender(readRunOf({ ...result, startedAt: 305 }, seventh));
    expect(page.result.current).toBe("");
    page.rerender(readRunOf({ ...start, startedAt: 605 }, mine));
    page.rerender(readRunOf({ ...result, startedAt: 905 }, { ...out, outAfter: 1, overall: 5 }));
    expect(page.result.current).toBe("");
    expect(readKeptBest(16)?.place).toBe(7);
});

it("says nothing of a better place among the first trucks out, and cheers the first time past them", () => {
    const start = { ...round, onAStorm: 16 };
    keepBest({ round: 0, place: 64, trucks: 64 });
    const page = renderHook(useBest, { initialProps: readRunOf(start, mine) });
    page.rerender(readRunOf({ ...start, leg: 1 }, { ...out, overall: 33 }));
    expect([page.result.current, readKeptBest(64)?.place]).toEqual(["", 33]);
    page.rerender(readRunOf(start, mine));
    page.rerender(readRunOf({ ...start, leg: 3 }, { ...out, outAfter: 1, overall: 32 }));
    expect([page.result.current, readKeptBest(64)?.place]).toEqual(["New best!", 32]);
});
