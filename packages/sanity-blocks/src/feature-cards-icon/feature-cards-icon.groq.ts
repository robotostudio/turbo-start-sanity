import { richTextFragment } from "../internal/groq-fragments";

export const featureCardsIconGroqProjection = /* groq */ `
  _type == "featureCardsIcon" => {
    eyebrow,
    title,
    ${richTextFragment},
    "cards": array::compact(cards[]{
      _key,
      _type,
      icon,
      title,
      ${richTextFragment},
    })
  }
`;
