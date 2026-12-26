import * as QuickActions from "expo-quick-actions";
import { deed } from "src/deed";
import { library } from "src/library";

/** Tells the phone what stands under the icon of the app: a new note, and the newest one. */
export const showQuickActions = async () => {
  const { add, open } = deed.do.notes;
  const newest = library.list().at(-1);

  const items: QuickActions.Action[] = [
    { id: add.id, title: add.look().title },
  ];

  if (newest !== undefined) {
    const { title } = open.look({ note: newest.id });

    items.push({
      id: open.id,
      title: `${title}: ${newest.title}`,
      params: { note: newest.id },
    });
  }

  await QuickActions.setItems(items);
};
