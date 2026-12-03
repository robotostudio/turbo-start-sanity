// What a newsletter sign-up returns to the form. The block owns the copy for
// each state, so the server action only says what happened.
export type SubscribeState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; error: "invalid-email" | "failed"; email: string };

export type SubscribeAction = (
  previous: SubscribeState,
  formData: FormData
) => Promise<SubscribeState>;

export const INITIAL_SUBSCRIBE_STATE: SubscribeState = { status: "idle" };

// A field people never see. A bot that fills it gets a success it cannot
// tell apart from a real one, and nothing is sent on. The name is one no
// autofill tool knows, so a person's browser never fills it for them.
export const HONEYPOT_FIELD = "nl_hp_field";
