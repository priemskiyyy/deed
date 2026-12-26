import { afterEach, expect, jest, test } from "@jest/globals";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import * as Linking from "expo-linking";
import * as QuickActions from "expo-quick-actions";
import { App } from "src/App";
import { library } from "src/library";
import { readLink } from "src/readLink";

// The phone itself: who listens, and what it starts the app with. The compiler checks the names of the real modules. Jest moves its mocks to the top, so this is a declaration.
function mockPhone() {
  return {
    // Without it each file gets a copy.
    __esModule: true,
    initial: undefined,
    getInitialURL: jest.fn(async () => null),
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    setItems: jest.fn(async () => {}),
  };
}

jest.mock("expo-linking", () => mockPhone());
jest.mock("expo-quick-actions", () => mockPhone());

const press = (name: string) =>
  act(async () => {
    fireEvent.press(screen.getByRole("button", { name }));
  });

const pressIn = (note: string, name: string) =>
  act(async () => {
    const row = within(screen.getByLabelText(note));

    fireEvent.press(row.getByRole("button", { name }));
  });

const openLink = (url: string) =>
  act(async () => {
    const [, tell] =
      jest.mocked(Linking.addEventListener).mock.calls.at(-1) ?? [];

    tell?.({ url });
  });

const pressQuickAction = (id: string, params: QuickActions.Action["params"]) =>
  act(async () => {
    const [tell] =
      jest.mocked(QuickActions.addListener).mock.calls.at(-1) ?? [];

    tell?.({ id, title: "", params: params ?? null });
  });

const listTitles = () => library.list().map(({ title }) => title);

const start = async () => {
  render(<App />);
  // Whatever started the app is told a moment later.
  await act(async () => {});
};

afterEach(cleanup);

test("the buttons: a new note, undo, and one that is gone for good", async () => {
  await start();
  await press("New note");
  expect(listTitles()).toEqual(["Milk", "The trip", "New note"]);

  await press("Undo: New note");
  expect(listTitles()).toEqual(["Milk", "The trip"]);

  await pressIn("Milk", "Open");
  expect(screen.getByRole("heading")).toHaveTextContent("Milk");

  await pressIn("Milk", "Delete for good");
  expect(screen.getByText("Wanted by: button")).toBeOnTheScreen();
  await press("No");
  expect(listTitles()).toEqual(["Milk", "The trip"]);
});

test("a link opens a note at once, and asks before it changes something", async () => {
  await start();
  await openLink("deednotes://run/notes.open?note=2");
  expect(screen.getByRole("heading")).toHaveTextContent("The trip");

  await openLink("deednotes://run/notes.add?title=Bread");
  expect(screen.getByText("Wanted by: link")).toBeOnTheScreen();
  expect(listTitles()).toEqual(["Milk", "The trip"]);
  await press("Yes");
  expect(listTitles()).toEqual(["Milk", "The trip", "Bread"]);
  await press("Undo: New note");
});

test("a link that makes no sense says so, and does nothing", async () => {
  await start();

  for (const [link, words] of [
    ["deednotes://run/notes.open?note=9", "There is no such note"],
    ["deednotes://run/notes.open", "This link does not work here."],
    ["deednotes://run/toString", "This link does not work here."],
  ]) {
    await openLink(link ?? "");
    expect(screen.getByRole("alert")).toHaveTextContent(words ?? "");
  }

  expect(listTitles()).toEqual(["Milk", "The trip"]);
});

test("a quick action is a press of the person", async () => {
  await start();
  await pressQuickAction("notes.open", { note: "2" });
  expect(screen.getByRole("heading")).toHaveTextContent("The trip");
  await pressQuickAction("notes.add", null);
  expect(listTitles()).toEqual(["Milk", "The trip", "New note"]);

  const note = library.list().at(-1)?.id;

  // The phone shows the newest one from now on.
  expect(jest.mocked(QuickActions.setItems).mock.lastCall).toEqual([
    [
      { id: "notes.add", title: "New note" },
      { id: "notes.open", title: "Open: New note", params: { note } },
    ],
  ]);
  await press("Undo: New note");
});

test("a link that starts the app can ask as well", async () => {
  jest
    .mocked(Linking.getInitialURL)
    .mockResolvedValueOnce("deednotes://run/notes.remove?note=1");
  await start();
  await press("Yes");
  expect(listTitles()).toEqual(["The trip"]);
});

test("so can a quick action, which is there at once", async () => {
  jest.replaceProperty(QuickActions, "initial", {
    id: "notes.remove",
    title: "",
    params: { note: "2" },
  });
  await start();
  expect(screen.getByText("Wanted by: quick action")).toBeOnTheScreen();
  await press("Yes");
  expect(listTitles()).toEqual([]);
});

test("a link about something else is none of this", () => {
  expect(readLink(null)).toBe(null);
  expect(readLink("no link")).toBe(null);
  expect(readLink("deednotes://settings")).toBe(null);
  expect(readLink("deednotes://run/a.b?c=1&c=2")).toEqual({
    action: "a.b",
    input: { c: "2" },
  });
});
