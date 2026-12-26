import type { AnyAction } from "src/types/AnyAction";

/** None when they break. The menu has said so by then, in `onError`. */
export const readChoices = ({ choices }: AnyAction) => {
  try {
    return choices?.() ?? [];
  } catch {
    return [];
  }
};
