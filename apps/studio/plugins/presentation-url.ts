import type { SanityDocument } from "@sanity/client";
import { EarthGlobeIcon } from "@sanity/icons/EarthGlobe";
import { useToast } from "@sanity/ui/toast";
import { useCallback } from "react";
import { definePlugin, getPublishedId } from "sanity";
import type {
  DocumentFieldAction,
  DocumentFieldActionProps,
  SlugValue,
} from "sanity";
import { useEditState } from "sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy";
import { useRouter } from "sanity/router";

function getDocumentSlug(
  draft?: SanityDocument<{ slug?: SlugValue }> | null,
  published?: SanityDocument<{ slug?: SlugValue }> | null,
) {
  return draft?.slug?.current || published?.slug?.current;
}

export const presentationUrl = definePlugin(() => ({
  name: "presentationUrl",
  document: {
    unstable_fieldActions: (prev: DocumentFieldAction[]) => [
      {
        name: "open-in-presentation",
        useAction: ({
          documentId,
          documentType,
          path,
        }: DocumentFieldActionProps) => {
          const publishedId = getPublishedId(documentId);
          const doc = useEditState(publishedId, documentType);
          const router = useRouter();
          const toast = useToast();
          const slug = getDocumentSlug(doc.draft, doc.published);

          const handlePresentationOpen = useCallback(() => {
            if (!slug) {
              toast.push({
                title: "No slug found",
                status: "error",
                description: "Please ensure the document has a valid slug",
              });

              return;
            }

            router.navigateUrl({
              path: `/presentation?preview=${encodeURIComponent(slug)}`,
            });
          }, [slug, toast, router]);

          return {
            type: "action" as const,
            icon: EarthGlobeIcon,
            hidden: path.length > 0,
            disabled: !slug,
            renderAsButton: true,
            onAction: handlePresentationOpen,
            title: "Open in Presentation",
          };
        },
      },
      ...prev,
    ],
  },
}));
