import type { Outcome } from "@priemskiyyy/deed";
import * as Linking from "expo-linking";
import * as QuickActions from "expo-quick-actions";
import { useEffect, useEffectEvent } from "react";
import { deed } from "src/deed";
import { readLink } from "src/readLink";

type Said = Outcome | { status: "unknown" };

/**
 * Does what a link or a quick action wants, also the one that started the app. Call it last in the component that is always there: what it runs needs whoever asks the person and whoever opens a note.
 */
export const useOutside = (onSaid: (said: Said) => void) => {
  const openLink = useEffectEvent(async (link: string | null) => {
    const wanted = readLink(link);

    if (wanted === null) {
      return;
    }

    // Anybody can send a link, so a person says yes before it changes something.
    const way = { from: "link", isAsked: true };

    onSaid(await deed.run(wanted.action, wanted.input, way));
  });

  const press = useEffectEvent(
    async ({ id, params }: Pick<QuickActions.Action, "id" | "params">) => {
      onSaid(await deed.run(id, params ?? {}, { from: "quick action" }));
    },
  );

  useEffect(() => {
    const links = Linking.addEventListener("url", ({ url }) => {
      openLink(url).catch(console.error);
    });

    const presses = QuickActions.addListener((action) => {
      press(action).catch(console.error);
    });

    Linking.getInitialURL().then(openLink).catch(console.error);

    if (QuickActions.initial !== undefined) {
      press(QuickActions.initial).catch(console.error);
    }

    return () => {
      links.remove();
      presses.remove();
    };
  }, []);
};
