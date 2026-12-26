import { DeedProvider } from "@priemskiyyy/deed-react";
import type { DeedProviderProps } from "@priemskiyyy/deed-react";
import { StrictMode } from "react";
import { App } from "src/App";

/** What the server renders and what the browser wakes up, so it has to be one thing. */
export const Root = ({ deed }: Pick<DeedProviderProps, "deed">) => (
  <StrictMode>
    <DeedProvider deed={deed}>
      <App />
    </DeedProvider>
  </StrictMode>
);
