/** One Portable Text paragraph holding a single plain span. */
export const para = (text: string) => [
  {
    _type: "block",
    style: "normal",
    children: [{ _type: "span", text }],
  },
];

/** A Mux asset every helper treats as playable. */
export const READY_MUX = {
  playbackId: "abc123",
  status: "ready",
  policy: "public",
  aspectRatio: "16:9",
};
