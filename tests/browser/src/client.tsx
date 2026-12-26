import { webmcp } from "@priemskiyyy/deed/agents";
import { hydrateRoot } from "react-dom/client";
import { createApp } from "src/createApp";
import { Root } from "src/Root";
import { seen } from "src/seen";

const app = createApp();
const root = document.getElementById("root");

if (root === null) {
  throw new Error("The page has no root.");
}

const agents = webmcp(app.deed, { trust: "free" });

agents.start();
window.app = app;
window.agents = agents;
window.seen = seen;

hydrateRoot(root, <Root deed={app.deed} />, {
  onRecoverableError: (error) => {
    seen.mismatches.push(String(error));
  },
});
