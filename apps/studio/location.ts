import { defineLocations } from "sanity/presentation";

interface SlugDoc {
  title?: string | null;
  slug?: string | null;
}

// Slugs are stored as full paths ("/about", "/blog/post"), so a slug is the
// href. A document with no slug yet has no page, so it gets no location.
function ownLocation(doc: SlugDoc | null) {
  if (!doc?.slug) {
    return [];
  }

  return [{ title: doc.title || "Untitled", href: doc.slug }];
}

export const locations = {
  blog: defineLocations({
    select: {
      title: "title",
      slug: "slug.current",
    },
    resolve: (doc) => ({
      locations: [...ownLocation(doc), { title: "Blog", href: "/blog" }],
    }),
  }),
  blogIndex: defineLocations({
    select: {
      title: "title",
    },
    resolve: (doc: SlugDoc | null) => ({
      locations: [{ title: doc?.title || "Blog", href: "/blog" }],
    }),
  }),
  homePage: defineLocations({
    select: {
      title: "title",
    },
    resolve: (doc: SlugDoc | null) => ({
      locations: [{ title: doc?.title || "Home", href: "/" }],
    }),
  }),
  page: defineLocations({
    select: {
      title: "title",
      slug: "slug.current",
    },
    resolve: (doc) => ({
      locations: ownLocation(doc),
    }),
  }),
};
