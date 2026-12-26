import { performance } from "node:perf_hooks";
import { z } from "zod";
import { action, Deed } from "../packages/core/dist/index.js";

// What a person would feel: how long the menu takes after a change, and one button. Run `pnpm build` first. It measures and refuses nothing, because a busy machine would fail for no reason.
const CHANGES = 200;
const LOOKS = 20_000;

const create = (count) =>
  new Deed({
    actions: {
      notes: Object.fromEntries(
        Array.from({ length: count }, (_, index) => [
          `act${index}`,
          action({
            title: () => `Action ${index}`,
            input: z.object({ note: z.string() }),
            when: ({ note }) => note !== "x" || "Not this one",
            run: () => {},
          }),
        ]),
      ),
    },
  });

/** The middle of five, so that one slow moment says nothing. */
const measure = (times, run) => {
  const lengths = Array.from({ length: 5 }, () => {
    const start = performance.now();

    for (let index = 0; index < times; index += 1) {
      run(index);
    }

    return (performance.now() - start) / times;
  });

  return lengths.sort((one, other) => one - other)[2];
};

for (const count of [30, 300, 3000]) {
  const deed = create(count);

  deed.select({ note: "1" });
  deed.subscribe(() => {});

  const menu = measure(count > 300 ? CHANGES / 10 : CHANGES, () => {
    deed.refresh();
    deed.offers();
  });

  const button = measure(LOOKS, (index) =>
    deed.do.notes.act1.look({ note: `${index % 100}` }),
  );

  console.log(
    `${count} actions: ${menu.toFixed(2)} ms for the whole menu after a change, ${(button * 1000).toFixed(1)} µs for one button.`,
  );
}
