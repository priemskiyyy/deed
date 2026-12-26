import { useAction, useDeed, useOn, useUndo } from "@priemskiyyy/deed-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import { Button } from "src/components/Button";
import { NoteRow } from "src/components/NoteRow";
import { describeOutcome } from "src/describeOutcome";
import { library } from "src/library";
import { showQuickActions } from "src/showQuickActions";
import { styles } from "src/styles";
import { useOutside } from "src/useOutside";

export const Notes = () => {
  const deed = useDeed();
  const { notes } = deed.do;
  const list = useSyncExternalStore(library.subscribe, library.list);
  const [opened, setOpened] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const add = useAction(notes.add);
  const undo = useUndo();
  const shown = list.find(({ id }) => id === opened);

  useOn(notes.open, {
    run: ({ note }) => {
      setOpened(note);
    },
  });

  useEffect(() => {
    showQuickActions().catch(console.error);
  }, [list]);

  useOutside((outcome) => {
    setSaid(describeOutcome(outcome));
  });

  return (
    <View style={styles.page}>
      <Text role="heading" style={styles.heading}>
        {shown?.title ?? "Notes"}
      </Text>
      {said === null ? null : <Text role="alert">{said}</Text>}
      {list.map((note) => (
        <NoteRow key={note.id} note={note} />
      ))}
      <Button label={add.title} onPress={add.run} />
      {undo === null ? null : (
        <Button label={`Undo: ${undo.title}`} onPress={undo.undo} />
      )}
    </View>
  );
};
