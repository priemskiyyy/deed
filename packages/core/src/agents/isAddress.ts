/** Whether `URL` can read it. JSON Schema only says `uri`, and Zod, Valibot and ArkType all find out like this. */
export const isAddress = (text: string) => {
  try {
    return new URL(text).href !== "";
  } catch {
    return false;
  }
};
