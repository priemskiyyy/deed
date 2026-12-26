import { useQuestion } from "@priemskiyyy/deed-react";
import { Modal, Text, View } from "react-native";
import { Button } from "src/components/Button";
import { styles } from "src/styles";

/** Asks before something is gone for good, and before a link changes anything. */
export const QuestionSheet = () => {
  const question = useQuestion();

  if (question === null) {
    return null;
  }

  return (
    <Modal
      onRequestClose={() => {
        question.answer(false);
      }}
    >
      <View style={styles.sheet}>
        <Text role="heading" style={styles.heading}>
          {question.title}
        </Text>
        <Text>{`Wanted by: ${question.from}`}</Text>
        <Button
          label="Yes"
          onPress={() => {
            question.answer(true);
          }}
        />
        <Button
          label="No"
          onPress={() => {
            question.answer(false);
          }}
        />
      </View>
    </Modal>
  );
};
