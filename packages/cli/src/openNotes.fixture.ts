import type { Server } from "@modelcontextprotocol/server";
import { action, Deed } from "@priemskiyyy/deed";
import { config } from "src/config";
import { runCli } from "src/runCli";
import { z } from "zod";

const input = z.object({ note: z.string().describe("The id of a note") });

/** An app with two notes in it. `isLoose` is what somebody changed about it since yesterday. */
export const createApp = ({ isLoose = false } = {}) => {
  const notes = new Set(["1", "2"]);

  const deed = new Deed({
    actions: {
      notes: {
        archive: action({
          title: () => "Archive\u001B[2J",
          keys: "E",
          describe: "Archives one note",
          kind: "change",
          input,
          when: ({ note }) => notes.has(note) || "There is no such note",
          run: ({ note }) => {
            notes.delete(note);
          },
        }),
        remove: action({
          describe: "Deletes one note for good",
          kind: isLoose ? "change" : "final",
          input,
          run: ({ note }) => {
            notes.delete(note);
          },
        }),
        find: action({ title: () => "Find" }),
      },
    },
  });

  return { deed, notes, state: () => notes };
};

/** The folder of an app, and what somebody sees who types a command there. */
export const openNotes = (text: string | null = null) => {
  const servers: (() => Server)[] = [];
  const lock = { text };
  /** What is said after a command has begun to serve. */
  const logged: string[] = [];

  const mine: unknown = config({
    create: createApp,
    inputs: {
      "notes.archive": { note: "1" },
      "notes.remove": [{ note: "1" }, { note: "2" }],
    },
  });

  /** Types `deed ...`, and says what is on the screen. */
  const typeWith = async (exported: unknown, line: string) => {
    const lines: string[] = [];

    const write = (said: string) => {
      lines.push(said);
      logged.push(said);
    };

    const words = line.split(" ").flatMap((word) => {
      if (word === "") {
        return [];
      }

      return [word];
    });

    const code = await runCli(words, {
      say: write,
      complain: write,
      load: () =>
        Promise.resolve({
          exported: { default: exported },
          lock: {
            read: () => lock.text,
            write: (now) => {
              lock.text = now;
            },
          },
        }),
      serve: (create) => {
        servers.push(create);
        logged.length = 0;

        return Promise.resolve();
      },
    });

    return [...lines, `ends with ${code}`];
  };

  return {
    lock,
    servers,
    logged,
    typeWith,
    type: (line: string) => typeWith(mine, line),
  };
};
