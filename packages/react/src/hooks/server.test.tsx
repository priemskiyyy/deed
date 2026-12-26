// @vitest-environment jsdom
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { DeedProvider } from "src/context/DeedProvider";
import { createNotes } from "src/hooks/hooks.fixture";
import { useAction } from "src/hooks/useAction";
import { useOffers } from "src/hooks/useOffers";
import { useOn } from "src/hooks/useOn";
import { useQuestion } from "src/hooks/useQuestion";
import { useSelect } from "src/hooks/useSelect";
import { useUndo } from "src/hooks/useUndo";
import { expect, test, vi } from "vitest";

const app = createNotes();
const { archive, find } = app.deed.do.notes;

const Page = () => {
  const { title, state } = useAction(archive, { note: "1" });
  const isAsked = useQuestion() !== null;
  const hasUndo = useUndo() !== null;
  const offers = useOffers();

  useSelect({ note: "1" });
  useOn(find, { run: () => {} });

  return (
    <p>{`${title}, ${state}, ${isAsked}, ${hasUndo}, ${offers.length}`}</p>
  );
};

test("a server renders what this person may do, and selects nothing", () => {
  expect(
    renderToString(
      <DeedProvider deed={app.deed}>
        <Page />
      </DeedProvider>,
    ),
  ).toBe("<p>Archive, ready, false, false, 6</p>");
  expect(app.deed.selected()).toEqual({});
});

test("a page from the server hydrates without a mismatch", async () => {
  const container = document.createElement("div");
  const onRecoverableError = vi.fn();

  const page = (
    <DeedProvider deed={app.deed}>
      <Page />
    </DeedProvider>
  );

  container.innerHTML = renderToString(page);

  const { firstChild } = container;

  const root = await act(async () =>
    hydrateRoot(container, page, { onRecoverableError }),
  );

  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container.firstChild).toBe(firstChild);
  expect(app.deed.selected()).toEqual({ note: "1" });

  act(() => {
    root.unmount();
  });
  expect(app.deed.selected()).toEqual({});
});
