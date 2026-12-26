/** Puts a full stop behind words of the app, unless they bring their own. */
export const endSentence = (text: string) => {
  if (/[.!?]$/u.test(text)) {
    return text;
  }

  return `${text}.`;
};
