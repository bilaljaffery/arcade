import { Button } from "@spawnite/engine";
import { useEffect, useState } from "react";
import { copyText } from "./copyText";
import { ordinal } from "./matchWords";
import { says } from "./says";

/** Seconds the button says it copied. */
export const copiedFor = 2;

/** Beside the two ways on: my place and the game's page, to send to a friend. It opens nothing and sends nothing. */
export function CopyLink({ place, trucks }: { place: number; trucks: number }) {
    const line = says.challenge(ordinal(place), trucks);
    //  A number for each copy, so a second press is told as long as the first.
    const [copies, setCopies] = useState(0);
    const [isTold, setIsTold] = useState(false);
    const [isRefused, setIsRefused] = useState(false);
    useEffect(() => {
        if (copies === 0) return;
        setIsTold(true);
        const timer = setTimeout(() => setIsTold(false), copiedFor * 1000);
        return () => clearTimeout(timer);
    }, [copies]);
    const press = async () => {
        const isCopied = await copyText(line);
        //  A second press that is refused too puts the line away.
        setIsRefused((was) => !isCopied && !was);
        if (isCopied) setCopies((count) => count + 1);
        else setIsTold(false);
    };
    return (
        <>
            {/* Both words lie in one place, so the button keeps its width. */}
            <Button className={`line-button moment-copy${isTold ? " is-copied" : ""}`} label="Copy link" onPress={() => void press()}>
                <span className="moment-copy-words">
                    <span>Copy link</span>
                    <span>Copied</span>
                </span>
            </Button>
            <span role="status" className="moment-copy-told">{isTold ? "Copied" : ""}</span>
            {isRefused ? (
                <div className="moment-line">
                    <p>{says.refused}</p>
                    {/* A finger or a key that selects here turns to no other driver. */}
                    <textarea readOnly value={line} aria-label="Your result and the link" onFocus={({ currentTarget }) => currentTarget.select()} onPointerDown={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} />
                </div>
            ) : null}
        </>
    );
}
