import { createContext } from "react";
import type { RegisteredDeed } from "src/types/RegisteredDeed";

export const DeedContext = createContext<RegisteredDeed | null>(null);
