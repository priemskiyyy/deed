import { renderToString } from "react-dom/server";
import { createApp } from "src/createApp";
import { Root } from "src/Root";

export const render = () => renderToString(<Root deed={createApp().deed} />);
