/** A Portable Text block, as loosely as the blocks' props type it. */
export interface ParaBlock {
  _type: string;
  style: string;
  children: { _type: string; text: string }[];
}

/** One Portable Text paragraph holding a single plain span. */
export const para = (text: string): ParaBlock[] => [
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
