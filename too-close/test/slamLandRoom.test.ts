// @vitest-environment node
import { readControlled, readGameSeconds, setTrait } from "@spawnite/engine/core";
import { expect, it } from "vitest";
import { CarTrait, resetCar, setCarFromRoom } from "../src/car/car";
import { slam } from "../src/car/drive";
import { reach, skipTo } from "./royaleRoom";

// Ada lunges to her right at Bea, who stands beside her on that side.
// Across several start seconds, the lunge must carry Ada into Bea once.
it("lands a right slam on the truck beside it, from several start seconds", async () => {
    const { room, pages } = await reach(20, ["Ada", "Bea"]);
    const [ada, bea] = pages.map((page) => readControlled(room.world, page.player, CarTrait)[0]!);
    const results: string[] = [];
    for (let n = 0; n < 6; n++) {
        await skipTo(room, 20 + n * 0.37);
        let x = 0;
        let z = 0;
        await room.runAuthoritativeSystem((step) => {
            ({ x, z } = { ...bea!.get(CarTrait)!.position });
            resetCar(step, ada!, { x: x - 3.2, z, yaw: 0 });
            resetCar(step, bea!, { x, z, yaw: 0 });
            setCarFromRoom(step, ada!, { slamAt: readGameSeconds(step), slamSide: 1, slamLanded: false });
        });
        const startX = ada!.get(CarTrait)!.position.x;
        await room.play(slam.windUp + slam.lunge + 0.1);
        const a = ada!.get(CarTrait)!;
        const b = bea!.get(CarTrait)!;
        results.push(`${n}: landed=${a.slamLanded} hit=${b.shovedAt > 0} adaMovedX=${(a.position.x - startX).toFixed(2)} beaMode=${b.mode}`);
        // Let Bea come down and the slam cool off before the next try.
        await room.play(4);
        await room.runAuthoritativeSystem((step) => {
            setCarFromRoom(step, bea!, { shovedAt: -10 });
        });
    }
    console.log(results.join("\n"));
    for (const r of results) expect(r).toMatch(/landed=true hit=true/);
}, 180_000);
