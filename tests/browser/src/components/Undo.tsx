import { useUndo } from "@priemskiyyy/deed-react";
import { Button } from "src/components/Button";

export const Undo = () => {
  const last = useUndo();

  if (last === null) {
    return null;
  }

  return (
    <Button label="undo" onPress={last.undo}>
      {last.title}
    </Button>
  );
};
