import { stress as stressApp } from "@priemskiyyy/deed/testing";
import type { Report } from "@priemskiyyy/deed/testing";
import { readCount } from "src/internal/readCount";
import type { Command } from "src/types/internal/Command";

const sayMoves = (moves: Report["moves"]) =>
  Object.entries(moves)
    .map(([move, count]) => `${count} ${move}`)
    .join(", ");

const sayUntouched = (untouched: string[]) => {
  if (untouched.length === 0) {
    return [];
  }

  return [
    `Never done: ${untouched.join(", ")}. Give better inputs, or a move that gets there.`,
  ];
};

const sayBroken = ({ lives, broken }: Report) => {
  if (broken === null) {
    return [`${lives} lives, and nothing went wrong.`];
  }

  const { law, story, seed } = broken;

  return [
    `Broken in life ${lives}: ${law}`,
    ...story.map((line) => `  ${line}`),
    `Once more: deed stress --lives 1 --seed ${seed}`,
  ];
};

export const stress: Command = {
  usage: "stress [--lives 1000] [--steps 25] [--seed 1]",
  about:
    "Lives random lives with people, agents and your own moves, until a law breaks. Then it tells the shortest story that shows it.",
  flags: ["lives", "steps", "seed"],
  run: async ({ config: { create, ...options }, flags }) => {
    const report = await stressApp(create, {
      ...options,
      ...(flags.lives !== undefined && { lives: readCount(flags.lives) }),
      ...(flags.steps !== undefined && { steps: readCount(flags.steps) }),
      ...(flags.seed !== undefined && { seed: readCount(flags.seed) }),
    });

    return {
      value: report,
      lines: [
        ...sayBroken(report),
        `What happened: ${sayMoves(report.moves)}.`,
        ...sayUntouched(report.untouched),
      ],
      isFine: report.broken === null,
    };
  },
};
