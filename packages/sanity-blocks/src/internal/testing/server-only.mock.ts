// Next aliases `server-only` to an empty module for Server Components. Vitest
// resolves it like plain Node, whose default export throws, so tests point
// here instead.

export const SERVER_ONLY_MOCK = true;
