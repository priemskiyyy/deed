import { useOffers } from "@priemskiyyy/deed-react";
import { useEffect } from "react";

/** Whatever listens for keys, in a few lines. Deed does not. */
export const Keys = () => {
  const offers = useOffers();

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) {
        return;
      }

      const offer = offers.find(
        ({ keys, state }) =>
          keys?.toLowerCase() === event.key && state === "ready",
      );

      if (offer === undefined) {
        return;
      }

      const start: () => unknown = offer.run;

      event.preventDefault();
      start();
    };

    window.addEventListener("keydown", press);

    return () => {
      window.removeEventListener("keydown", press);
    };
  }, [offers]);

  return null;
};
