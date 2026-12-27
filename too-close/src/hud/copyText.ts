/** Puts words on the clipboard from a press. Answers whether they are there. The store's frame grants no clipboard, so
 *  `writeText` is refused there in Chromium: what a page selects itself every browser still copies, inside the press. */
export async function copyText(text: string): Promise<boolean> {
    const before = document.activeElement;
    const field = document.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.setAttribute("aria-hidden", "true");
    //  Under 16 px an iPhone zooms in on it.
    field.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;pointer-events:none";
    document.body.append(field);
    let isCopied = false;
    try {
        field.focus({ preventScroll: true });
        field.setSelectionRange(0, text.length);
        isCopied = document.execCommand("copy");
    } catch {
        //  A browser without the command.
    }
    field.remove();
    if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    if (isCopied) return true;
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}
