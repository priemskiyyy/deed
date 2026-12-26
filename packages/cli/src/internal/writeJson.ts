/** Characters that a terminal may take for an order. JSON lets some of them stand as they are. */
const ORDERS = /[\u007f-\u009f]/g;

const escape = (character: string) =>
  `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`;

/** JSON for a program that reads a terminal: whoever parses it gets every character back. */
export const writeJson = (value: unknown) =>
  JSON.stringify(value, null, 2).replaceAll(ORDERS, escape);
