import { richTextFragment, urlFragment } from "../internal/groq-fragments";

export const faqAccordionGroqProjection = /* groq */ `
  _type == "faqAccordion" => {
    eyebrow,
    title,
    subtitle,
    "categories": categories[]{
      _key,
      title,
      "faqs": array::compact(faqs[]->{
        title,
        _id,
        _type,
        ${richTextFragment}
      })
    },
    link{
      title,
      description,
      ${urlFragment}
    }
  }
`;
