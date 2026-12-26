type ButtonProps = {
  /** Whatever comes back is not looked at. */
  onPress: () => unknown;
  isDisabled?: boolean;
  children: string;
};

export const Button = ({
  onPress,
  isDisabled = false,
  children,
}: ButtonProps) => (
  <button
    disabled={isDisabled}
    onClick={() => {
      onPress();
    }}
  >
    {children}
  </button>
);
