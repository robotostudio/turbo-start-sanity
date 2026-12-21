import {
  buttonsFragment,
  imageFragment,
  richTextFragment,
  urlFragment,
} from "../internal/groq-fragments";

export const ctaGroqProjection = /* groq */ `
  _type == "cta" => {
    eyebrow,
    title,
    ${richTextFragment},
    ${buttonsFragment},
    usedByTeams {
      title,
      "logos": array::compact(logos[]{
        _key,
        _type,
        ${urlFragment},
        ${imageFragment},
      })
    },
  }
`;
