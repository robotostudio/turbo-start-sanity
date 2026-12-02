import { CopyIcon } from "@sanity/icons/Copy";
import { Box, Button, Card, Flex, Stack, Text, TextInput } from "@sanity/ui";
import type { ChangeEvent, JSX } from "react";
import { useCallback, useMemo } from "react";
import { set, useFormValue } from "sanity";
import type { ObjectFieldProps, SlugValue } from "sanity";

import { ValidationMessages } from "@/components/url-slug/validation-messages";
import { PRESENTATION_ORIGIN_URL } from "@/utils/constant";
import { generateSlugFromTitle } from "@/utils/slug-generation";

const monoStyle = { fontFamily: "monospace" } as const;

async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    try {
      const textArea = document.createElement("textarea");

      textArea.value = text;
      document.body.append(textArea);
      textArea.select();
      // oxlint-disable-next-line typescript/no-deprecated -- the only copy left when the async Clipboard API rejects (no focus or no permission)
      document.execCommand("copy");
      textArea.remove();
    } catch {
      // Silently handle fallback errors
    }
  }
}

export function PathnameFieldComponent(
  props: ObjectFieldProps<SlugValue>,
): JSX.Element {
  const {
    inputProps: { onChange, value, readOnly },
    title,
    description,
    validation,
  } = props;

  // SAFETY: the empty path reads the whole document this field sits in.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the empty path reads the whole document this field sits in
  const document = useFormValue([]) as
    | { _type: string; title?: string }
    | undefined;

  const documentTitle = document?.title;
  const documentType = document?._type;
  const currentSlug = value?.current || "";

  const errors = useMemo(
    () => [
      ...new Set(
        validation
          .filter((v) => v.level === "error")
          .flatMap((v) => v.message.split("; ")),
      ),
    ],
    [validation],
  );

  const warnings = useMemo(
    () => [
      ...new Set(
        validation
          .filter((v) => v.level === "warning")
          .flatMap((v) => v.message.split("; ")),
      ),
    ],
    [validation],
  );

  const localizedPathname = currentSlug.startsWith("/")
    ? currentSlug
    : `/${currentSlug}`;

  const fullUrl = `${PRESENTATION_ORIGIN_URL || ""}${localizedPathname}`;

  const handleChange = useCallback(
    (newValue: string) => {
      try {
        onChange(set({ current: newValue, _type: "slug" }));
      } catch {
        // Validation will show user-friendly messages
      }
    },
    [onChange],
  );

  const handleSlugChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      handleChange(e.target.value);
    },
    [handleChange],
  );

  const handleGenerate = useCallback(() => {
    try {
      if (!(documentTitle?.trim() && documentType)) {
        return;
      }

      const generatedSlug = generateSlugFromTitle(
        documentTitle,
        documentType,
        currentSlug,
      );

      if (generatedSlug) {
        handleChange(generatedSlug);
      }
    } catch {
      // Silently handle errors
    }
  }, [documentTitle, documentType, currentSlug, handleChange]);

  const handleCopyUrl = useCallback(() => {
    void copyToClipboard(fullUrl);
  }, [fullUrl]);

  const generateDisabled = !documentTitle?.trim() || readOnly;

  return (
    <Stack gap={4}>
      {(title || description) && (
        <Stack gap={2}>
          {title && (
            <Text size={1} weight="semibold">
              {title}
            </Text>
          )}
          {description && (
            <Text muted size={1}>
              {description}
            </Text>
          )}
        </Stack>
      )}

      <Stack gap={4}>
        <Stack gap={2}>
          <Text size={1} weight="medium">
            URL Path
          </Text>
          <Flex align="center" gap={2}>
            <Box flex={1}>
              <TextInput
                disabled={readOnly}
                fontSize={1}
                onChange={handleSlugChange}
                placeholder="e.g., /about-us or /blog/my-post"
                style={monoStyle}
                value={currentSlug}
              />
            </Box>
            <Button
              disabled={generateDisabled}
              fontSize={1}
              mode="ghost"
              onClick={handleGenerate}
              text="Generate"
              tone="primary"
            />
          </Flex>
        </Stack>

        <ValidationMessages errors={errors} warnings={warnings} />

        <Text muted size={1}>
          Must start with a forward slash (/). Use forward slashes to create
          nested paths. Only lowercase letters, numbers, hyphens, and slashes
          are allowed.
        </Text>

        {currentSlug && errors.length === 0 && (
          <Stack gap={2}>
            <Text size={1} weight="medium">
              Preview
            </Text>
            <Flex align="center" gap={2}>
              <Card border flex={1} padding={3} radius={2} tone="transparent">
                <Text muted size={1} style={monoStyle}>
                  {fullUrl}
                </Text>
              </Card>
              <Button
                icon={CopyIcon}
                mode="ghost"
                onClick={handleCopyUrl}
                padding={2}
                title="Copy URL"
              />
            </Flex>
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}
