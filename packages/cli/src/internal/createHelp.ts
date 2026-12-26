import { COMMANDS } from "src/commands/commands";

const describe = ({ usage, about }: { usage: string; about: string }) =>
  `deed ${usage}\n    ${about}`;

export const createHelp =
  () => `${Array.from(COMMANDS.values()).map(describe).join("\n\n")}

--json            for a program
--config <file>   when it is not deed.config.ts

It ends with 0, with 1 when there is something to look at, and with 2 when it could not run.
Beside your package.json it needs a deed.config.ts. \`create\` makes a new app, as for \`attack\` and \`stress\`:

    import { config } from "@priemskiyyy/deed-cli";
    import { createApp } from "./src/createApp";

    export default config({
      create: createApp,
      inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
    });
`;
