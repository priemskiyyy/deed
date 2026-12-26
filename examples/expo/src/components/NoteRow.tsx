import { useAction, useDeed } from "@priemskiyyy/deed-react";
import { Text, View } from "react-native";
import { Button } from "src/components/Button";
import type { Note } from "src/library";
import { styles } from "src/styles";

type NoteRowProps = { note: Note };

export const NoteRow = ({ note }: NoteRowProps) => {
  const deed = useDeed();
  const { notes } = deed.do;
  const open = useAction(notes.open, { note: note.id });
  const remove = useAction(notes.remove, { note: note.id });

  return (
    <View aria-label={note.title} style={styles.row}>
      <Text style={styles.grow}>{note.title}</Text>
      <Button
        isDisabled={open.state !== "ready"}
        label={open.title}
        onPress={open.run}
      />
      <Button
        isDisabled={remove.state !== "ready"}
        label={remove.title}
        onPress={remove.run}
      />
    </View>
  );
};
