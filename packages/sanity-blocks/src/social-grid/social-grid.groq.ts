import { imageFields, urlFragment } from "../internal/groq-fragments";

export const socialGridGroqProjection = /* groq */ `
  _type == "socialGrid" => {
    eyebrow,
    title,
    subtitle,
    "socials": array::compact(socials[]{
      _key,
      _type,
      platform,
      label,
      ${urlFragment},
      "logo": logo{
        ${imageFields}
      }
    })
  }
`;
