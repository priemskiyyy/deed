/** Every action with what to try it with. One is as good as a list of one, because an input is never a list. */
export const readSamples = (inputs: object) => {
  const samples = new Map<string, object[]>();

  const given = new Map<string, object | object[]>(Object.entries(inputs));

  for (const [id, one] of given) {
    samples.set(id, [one].flat());
  }

  return samples;
};
