import { Pressable, Text } from "react-native";
import { styles } from "src/styles";

type ButtonProps = {
  label: string;
  isDisabled?: boolean;
  /** What it gives back is for others, such as the outcome of an action. */
  onPress: () => unknown;
};

export const Button = ({ label, isDisabled = false, onPress }: ButtonProps) => (
  <Pressable
    disabled={isDisabled}
    onPress={onPress}
    role="button"
    style={[styles.button, isDisabled && styles.off]}
  >
    <Text>{label}</Text>
  </Pressable>
);
