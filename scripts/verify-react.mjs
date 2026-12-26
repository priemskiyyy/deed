import { testWithOlder } from "./testWithOlder.mjs";

// The hooks promise to work with every React 19, and all other checks run the newest one. What an effect sees has changed from one to the next.

const versions = [
  // An `Activity` came with 19.2. The random trees do without.
  testWithOlder("react-19.0", "react", [
    "packages/react",
    "--testNamePattern",
    "^(?!.*in an Activity)",
  ]),
  testWithOlder("react-19.2", "react", ["packages/react"]),
];

console.log(`The hooks work with React ${versions.join(" and ")} too.`);
