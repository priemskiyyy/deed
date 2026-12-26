import { useOffers } from "@priemskiyyy/deed-react";
import { Button } from "src/components/Button";
import { useSeen } from "src/useSeen";

export const Menu = () => {
  const offers = useOffers();

  useSeen("menu");

  return (
    <ul aria-label="menu">
      {offers.map(({ id, title, state, why, run }) => (
        <li key={id}>
          <Button
            isDisabled={state !== "ready"}
            label={id}
            why={why}
            onPress={run}
          >
            {title}
          </Button>
        </li>
      ))}
    </ul>
  );
};
