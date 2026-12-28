// Writes the installable component. Run "npm run registry" after changing studio/section.js.
import { writeFileSync } from "node:fs";
import { componentSource, registryItem } from "./studio/section.js";

writeFileSync(new URL("r/project-section.tsx", import.meta.url), componentSource);
writeFileSync(new URL("r/project-section.json", import.meta.url), `${JSON.stringify(registryItem, null, 2)}\n`);
