import { DeedProvider } from "@priemskiyyy/deed-react";
import { Notes } from "src/components/Notes";
import { QuestionSheet } from "src/components/QuestionSheet";
import { deed } from "src/deed";

// The sheet comes first: a quick action that starts the app may have to ask, and the effects of a sibling above run before those below.
export const App = () => (
  <DeedProvider deed={deed}>
    <QuestionSheet />
    <Notes />
  </DeedProvider>
);
