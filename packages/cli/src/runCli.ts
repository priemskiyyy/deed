import { COMMANDS } from "src/commands/commands";
import { CommandError } from "src/internal/CommandError";
import { createHelp } from "src/internal/createHelp";
import { readConfig } from "src/internal/readConfig";
import { readWords } from "src/internal/readWords";
import { toMessage } from "src/internal/toMessage";
import { writeJson } from "src/internal/writeJson";
import type { Answer } from "src/types/internal/Answer";
import type { Command } from "src/types/internal/Command";
import type { Flags } from "src/types/internal/Flags";
import type { Terminal } from "src/types/internal/Terminal";

/** Refuses what this command does not know, instead of doing something else than was asked. */
const checkWords = (
  { usage, flags: known }: Command,
  { words, flags }: { words: string[]; flags: Flags },
) => {
  const isStrange = Object.entries(flags).some(
    ([name, value]) =>
      value !== undefined && !known.some((one) => one === name),
  );

  if (words.length > 0 || isStrange) {
    throw new CommandError(`write it like this: deed ${usage}`);
  }
};

/** A terminal takes some characters for an order, and what it says comes from an app or from an agent. */
const guard = (terminal: Terminal): Terminal => {
  const clean = (text: string) => text.replaceAll(/[^\P{Cc}\n]/gu, " ");

  return {
    ...terminal,
    say: (line) => {
      terminal.say(clean(line));
    },
    complain: (line) => {
      terminal.complain(clean(line));
    },
  };
};

const say = (
  { value, lines }: Answer,
  { terminal, isJson }: { terminal: Terminal; isJson: boolean },
) => {
  if (isJson) {
    terminal.say(writeJson(value));

    return;
  }

  for (const line of lines) {
    terminal.say(line.replaceAll("\n", " "));
  }
};

const run = async (args: string[], terminal: Terminal) => {
  const { words, flags, config: file, isJson, isHelp } = readWords(args);
  const [name, ...rest] = words;

  if (isHelp || name === undefined) {
    terminal.say(createHelp());

    return 0;
  }

  const command = COMMANDS.get(name);

  if (command === undefined) {
    throw new CommandError(
      `there is no command "${name}". There is ${Array.from(COMMANDS.keys()).join(", ")}.`,
    );
  }

  checkWords(command, { words: rest, flags });

  const { exported, lock } = await terminal.load(file);
  const config = readConfig(exported);
  const answer = await command.run({ config, flags, lock, terminal });

  if (answer === null) {
    return 0;
  }

  say(answer, { terminal, isJson });

  if (answer.isFine) {
    return 0;
  }

  return 1;
};

/** Does what somebody typed, and answers with the code that the process ends with: 0 is fine, 1 is something to look at, and 2 is a command that could not run. */
export const runCli = async (args: string[], unguarded: Terminal) => {
  const terminal = guard(unguarded);

  try {
    return await run(args, terminal);
  } catch (error) {
    terminal.complain(`deed: ${toMessage(error).replace(/^Deed: /, "")}`);

    return 2;
  }
};
