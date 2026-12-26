type ButtonProps = {
  /** Whatever comes back is not looked at. */
  onPress: () => unknown;
  isDisabled?: boolean;
  label?: string | undefined;
  why?: string | null;
  children: string;
};

export const Button = ({
  onPress,
  isDisabled = false,
  label,
  why = null,
  children,
}: ButtonProps) => (
  <button
    aria-label={label}
    disabled={isDisabled}
    title={why ?? undefined}
    onClick={() => {
      onPress();
    }}
  >
    {children}
  </button>
);
