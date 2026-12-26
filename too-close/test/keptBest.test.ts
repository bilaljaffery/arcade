import { afterEach, beforeEach, expect, it, vi } from "vitest";

const open = async () => {
    vi.resetModules();
    return import("../src/hud/keptBest");
};
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

const first = { round: 0, place: 19, trucks: 32 };
const second = { round: 1, place: 16, trucks: 32 };
const final = { round: 2, place: 5, trucks: 32 };

it("keeps the first finish across visits without calling it an improvement", async () => {
    const page = await open();
    expect(page.readKeptBest(32)).toBeUndefined();
    expect(page.keepBest(first)).toEqual({ best: first, isNew: false });
    expect((await open()).readKeptBest(32)).toEqual(first);
});

it("rewards a farther round and then a better overall place, once each", async () => {
    const page = await open();
    page.keepBest(first);
    expect(page.keepBest(second)).toEqual({ best: second, isNew: true });
    expect(page.keepBest(first)).toEqual({ best: second, isNew: false });
    expect(page.keepBest(final)).toEqual({ best: final, isNew: true });
    const winner = { ...final, place: 1 };
    expect(page.keepBest(winner)).toEqual({ best: winner, isNew: true });
    expect(page.keepBest(winner)).toEqual({ best: winner, isNew: false });
    expect(page.keepBest(final)).toEqual({ best: winner, isNew: false });
    expect((await open()).readKeptBest(32)).toEqual(winner);
});

it("compares only matches that started with the same number of trucks", async () => {
    const page = await open();
    page.keepBest(first);
    const smaller = { round: 0, place: 9, trucks: 16 };
    const larger = { round: 1, place: 25, trucks: 64 };
    expect(page.keepBest(smaller)).toEqual({ best: smaller, isNew: false });
    expect(page.keepBest(larger)).toEqual({ best: larger, isNew: false });
    const again = await open();
    expect([16, 32, 64].map(again.readKeptBest)).toEqual([smaller, first, larger]);
});

it("ignores unreadable records and places impossible in that round", async () => {
    const page = await open();
    for (const value of ["{", "null", "3", "[]", "{}", ...[
        { ...first, place: "19" }, { ...first, round: -1 }, { ...first, round: 0.1 }, { ...first, place: 19.5 },
        { ...first, place: 33 }, { ...first, place: 16 }, { ...second, place: 17 }, { ...second, place: 8 },
        { ...final, place: 0 }, { ...final, place: 9 }, { ...final, round: 3 }, { ...final, trucks: 16 },
    ].map((entry) => JSON.stringify(entry))]) {
        localStorage.setItem("too-close-best-32", value);
        expect(page.readKeptBest(32), value).toBeUndefined();
    }
    expect(page.keepBest(first)).toEqual({ best: first, isNew: false });
    expect((await open()).readKeptBest(32)).toEqual(first);
});

it("keeps a finish on the page when the browser denies storage", async () => {
    const page = await open();
    const blocked = () => { throw new Error("blocked"); };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    expect(page.readKeptBest(32)).toBeUndefined();
    expect(page.keepBest(second)).toEqual({ best: second, isNew: false });
    expect(page.keepBest(first)).toEqual({ best: second, isNew: false });
    expect(page.readKeptBest(32)).toEqual(second);
});

it("keeps an improvement on the page when the browser can only read", async () => {
    const page = await open();
    page.keepBest(first);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(page.keepBest(final)).toEqual({ best: final, isNew: true });
    expect(page.keepBest(second)).toEqual({ best: final, isNew: false });
    expect((await open()).readKeptBest(32)).toEqual(first);
});

it("never overwrites an earlier best it could not read", async () => {
    const page = await open();
    page.keepBest(final);
    const returned = await open();
    vi.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => { throw new Error("blocked"); });
    returned.keepBest(first);
    expect((await open()).readKeptBest(32)).toEqual(final);
});
