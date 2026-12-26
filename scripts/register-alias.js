import { registerHooks } from "node:module";

// Next.js reads the "@/" alias from jsconfig.json. Node.js needs this to run the
// tests and the admin command, which use the same modules.
const src = new URL("../src/", import.meta.url);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith("@/")) return nextResolve(specifier, context);
    return nextResolve(new URL(`${specifier.slice(2)}.js`, src).href, context);
  },
});
