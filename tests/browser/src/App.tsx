import { useDeed, useOn, useSelect } from "@priemskiyyy/deed-react";
import { useEffect, useState } from "react";
import { Find } from "src/components/Find";
import { Keys } from "src/components/Keys";
import { Menu } from "src/components/Menu";
import { Question } from "src/components/Question";
import { Row } from "src/components/Row";
import { Undo } from "src/components/Undo";

export const App = () => {
  const deed = useDeed();
  const { open } = deed.do.notes;
  const [at, setAt] = useState("n1");
  const [notes, setNotes] = useState(["n1", "n2"]);
  const [has, setHas] = useState({ find: true, question: true });

  useSelect({ note: at });
  useOn(open, {
    run: ({ note }) => {
      setAt(note);
    },
    choices: () =>
      notes.map((note) => ({
        id: note,
        title: `Open ${note}`,
        input: { note },
      })),
  });

  useEffect(() => {
    window.turn = { select: setAt, open: setNotes, show: setHas };
  }, []);

  return (
    <main>
      <output aria-label="at">{at}</output>
      <Row note="n1" />
      <Row note="n2" />
      <Row note="n3" />
      <Menu />
      <Keys />
      {has.find ? <Find /> : null}
      {has.question ? <Question /> : null}
      <Undo />
    </main>
  );
};
