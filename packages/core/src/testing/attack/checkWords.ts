import { endSentence } from "src/testing/endSentence";
import type { Entry } from "src/types/Entry";

const readTitle = ({ action }: Entry) => {
  try {
    return { title: action.title?.() };
  } catch (error) {
    return { broken: String(error) };
  }
};

/** What people and agents read about the actions, and what is pressed for them. */
export const checkWords = (entries: Entry[]) => {
  const keys = new Map<string, string>();
  const titles = new Map<string, string>();

  return entries.flatMap((entry) => {
    const found: string[] = [];
    const { id, action } = entry;

    // Two components may share a key when they are never on the screen together.
    if (action.keys !== undefined && action.run !== undefined) {
      const pressed = action.keys.toLowerCase();
      const other = keys.get(pressed);

      if (other !== undefined) {
        found.push(
          `"${action.keys}" is pressed for "${other}" and for "${id}".`,
        );
      }

      keys.set(pressed, id);
    }

    const { title, broken } = readTitle(entry);

    if (broken !== undefined) {
      found.push(endSentence(`The title of "${id}" breaks: ${broken}`));
    }

    if (title !== undefined) {
      const twin = titles.get(title);

      if (twin !== undefined) {
        found.push(`"${twin}" and "${id}" are both called "${title}".`);
      }

      titles.set(title, id);
    }

    return found;
  });
};
