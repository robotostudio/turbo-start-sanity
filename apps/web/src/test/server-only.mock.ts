// Next aliases `server-only` to an empty module for Server Components. Vitest
// resolves it like plain Node, whose default export throws, so tests point
// here instead. Nothing imports a value from it: the export only keeps this
// file a module.
export const SERVER_ONLY_MOCK = true;
