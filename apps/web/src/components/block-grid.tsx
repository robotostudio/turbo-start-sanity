import { Fragment } from "react";
import type { JSX, ReactNode } from "react";

interface BlockGridProps {
  readonly keys: readonly string[];
  readonly blocks: ReadonlyMap<string, ReactNode>;
  readonly dataSanity: string;
}

/** The page builder's grid of already rendered blocks, in `keys` order. */
export function BlockGrid({
  keys,
  blocks,
  dataSanity,
}: BlockGridProps): JSX.Element {
  return (
    <div className="grid min-w-0 grid-cols-1" data-sanity={dataSanity}>
      {keys.map((key) => (
        <Fragment key={key}>{blocks.get(key)}</Fragment>
      ))}
    </div>
  );
}
