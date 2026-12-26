import { useDeed, useOn } from "@priemskiyyy/deed-react";
import { useRef } from "react";

export const Find = () => {
  const deed = useDeed();
  const { find } = deed.do.notes;
  const field = useRef<HTMLInputElement>(null);

  useOn(find, {
    run: () => {
      field.current?.focus();
    },
  });

  return <input aria-label="find" ref={field} />;
};
