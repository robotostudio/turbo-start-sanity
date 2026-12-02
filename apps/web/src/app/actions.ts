"use server";

import { setTimeout as sleep } from "node:timers/promises";

import { draftMode } from "next/headers";

const DISABLE_DELAY = 1000;

export async function disableDraftMode(): Promise<void> {
  const draft = await draftMode();
  draft.disable();
  await sleep(DISABLE_DELAY);
}
