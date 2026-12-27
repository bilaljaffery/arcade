// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { copiedFor, CopyLink } from "../src/hud/CopyLink";
import { copyText } from "../src/hud/copyText";
import { ordinal } from "../src/hud/matchWords";
import { says } from "../src/hud/says";

const taken: string[] = [];
const copy = vi.fn<(command: string) => boolean>();
const write = vi.fn<(text: string) => Promise<void>>();
/** A browser that copies what is selected, as every one does inside the store's frame. */
const copySelected = () => {
    const field = document.activeElement as HTMLTextAreaElement;
    taken.push(field.value.slice(field.selectionStart, field.selectionEnd));
    return true;
};

beforeEach(() => {
    vi.useFakeTimers();
    taken.length = 0;
    copy.mockReset().mockImplementation(copySelected);
    write.mockReset().mockRejectedValue(new Error("refused"));
    Object.assign(document, { execCommand: copy });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: write } });
});
afterEach(() => (cleanup(), vi.useRealTimers()));

const page = "https://spawnite.com/games/85618478";
const show = (place = 3) => {
    const { container } = render(<CopyLink place={place} trucks={32} />);
    const button = () => container.querySelector<HTMLElement>("button.moment-copy")!;
    return { container, button, press: () => act(async () => void fireEvent.click(button())), said: () => [button().classList.contains("is-copied"), container.querySelector("[role=status]")!.textContent] };
};

it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [16, "16th"],
    [21, "21st"],
    [32, "32nd"],
])("tells place %i, and the page that anyone can open", (place, word) => {
    expect(says.challenge(ordinal(place), 32)).toBe(`I finished ${word} of 32 trucks in Too Close. Your turn: ${page}`);
});

it("copies the line once with each press, says so, and goes back to its word", async () => {
    const { container, press, said } = show();
    expect([taken, said()]).toEqual([[], [false, ""]]);
    await press();
    expect([taken, said()]).toEqual([[says.challenge("3rd", 32)], [true, "Copied"]]);
    //  Nothing stays on the page of what was selected.
    expect(document.querySelector("textarea")).toBeNull();
    act(() => void vi.advanceTimersByTime(copiedFor * 1000 + 50));
    expect(said()).toEqual([false, ""]);
    await press();
    expect([taken.length, write.mock.calls.length, container.querySelectorAll(".moment-line").length]).toEqual([2, 0, 0]);
});

it("keeps the button under a key that pressed it", async () => {
    const { button, press } = show();
    button().focus();
    await press();
    expect(document.activeElement).toBe(button());
});

it("takes the browser's other way where the first is refused", async () => {
    copy.mockReturnValue(false);
    write.mockResolvedValue();
    expect(await copyText("a line")).toBe(true);
    expect(write.mock.calls).toEqual([["a line"]]);
});

it("never says Copied where nothing was, and shows the line to select", async () => {
    copy.mockImplementation(() => {
        throw new Error("no such command");
    });
    const { container, press, said } = show(16);
    await press();
    expect(said()).toEqual([false, ""]);
    const line = container.querySelector<HTMLTextAreaElement>(".moment-line textarea")!;
    expect([line.value, line.readOnly]).toEqual([says.challenge("16th", 32), true]);
    expect(container.querySelector(".moment-line p")!.textContent).toBe(says.refused);
    //  A second press puts it away, and so does one that copies.
    await press();
    expect(container.querySelector(".moment-line")).toBeNull();
    await press();
    expect(container.querySelector(".moment-line")).not.toBeNull();
    copy.mockImplementation(copySelected);
    await press();
    expect([container.querySelector(".moment-line"), said()[0]]).toEqual([null, true]);
});

it("tells the place on the screen at each press, not one of the match before", async () => {
    const { container, rerender } = render(<CopyLink place={19} trucks={32} />);
    const press = () => act(async () => void fireEvent.click(container.querySelector("button")!));
    await press();
    rerender(<CopyLink place={2} trucks={32} />);
    await press();
    expect(taken).toEqual([says.challenge("19th", 32), says.challenge("2nd", 32)]);
});
