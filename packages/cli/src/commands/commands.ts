import { attack } from "src/commands/attack";
import { list } from "src/commands/list";
import { lock } from "src/commands/lock";
import { mcp } from "src/commands/mcp";
import { stress } from "src/commands/stress";
import type { Command } from "src/types/internal/Command";

export const COMMANDS = new Map<string, Command>(
  Object.entries({ list, lock, attack, stress, mcp }),
);
