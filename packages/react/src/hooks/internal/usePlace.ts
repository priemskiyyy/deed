import {
  useEffect,
  useInsertionEffect,
  useLayoutEffect,
  useState,
} from "react";
import type { Seat } from "src/types/Seat";
import { tree } from "src/utils/tree";

/** Where a component stands in the tree. It keeps its place until somebody has to know who stands before whom. */
export const usePlace = () => {
  const [renewals, setRenewals] = useState(() => tree.renewals);
  const [place, setPlace] = useState(() => tree.take(renewals));

  const [seat] = useState((): Seat => ({
    first: place.position,
    place,
    isAsked: false,
    misses: 0,
    leftAfter: 0,
  }));

  if (place.renewal !== renewals) {
    setPlace(tree.take(renewals));
  }

  // Before anybody says something, so that nobody is compared with a place from before. Of all effects, only this one comes for what is hidden as well.
  useInsertionEffect(() => {
    tree.sit(seat, place);
  }, [seat, place]);

  useLayoutEffect(
    () =>
      tree.listen(seat, () => {
        setRenewals(tree.renewals);
      }),
    [seat],
  );

  // Before 19.2, no other effect ends when somebody hidden is gone for good.
  useEffect(
    () => () => {
      tree.forget(seat);
    },
    [seat],
  );

  return { seat, place };
};
