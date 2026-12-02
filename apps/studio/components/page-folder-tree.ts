import { getPublishedId } from "sanity";

import { getTitleCase } from "@/utils/helper";

export interface DocumentData {
  _id: string;
  title: string;
  slug: string;
}

export interface FolderNode {
  title: string;
  path: string;
  count: number;
  documents: DocumentData[];
  children: Record<string, FolderNode>;
}

export const DOCUMENTS_QUERY = `
  *[_type == $schemaType && defined(slug.current)] {
      _id,
      title,
      "slug": slug.current
    }
`;

// Case-insensitive alphabetical compare for deterministic ordering
export const compareAlpha = (a: string, b: string): number =>
  a.localeCompare(b, undefined, { sensitivity: "base" });

export const byDocumentTitle = (a: DocumentData, b: DocumentData): number =>
  compareAlpha(a.title || a.slug, b.title || b.slug);

// Drafts and published docs both come back from the query; collapse to one row.
export const deduplicateDocuments = (
  documents: DocumentData[],
): DocumentData[] => {
  const documentMap = new Map<string, DocumentData>();

  for (const doc of documents) {
    if (!(doc._id && doc.slug)) {
      continue;
    }

    const normalizedId = getPublishedId(doc._id);

    // Prefer the published version when both exist.
    if (!(documentMap.has(normalizedId) && doc._id.startsWith("drafts."))) {
      documentMap.set(normalizedId, {
        ...doc,
        _id: normalizedId,
      });
    }
  }

  return [...documentMap.values()];
};

// Each "/" in a slug becomes a folder level, so /a/b/c nests three deep.
const processDocumentIntoStructure = (
  doc: DocumentData,
  folderStructure: Record<string, FolderNode>,
): void => {
  if (!doc.slug) {
    return;
  }

  const segments = doc.slug.split("/").filter(Boolean);
  let level = folderStructure;
  let path = "";

  for (const [index, segment] of segments.entries()) {
    path = path ? `${path}/${segment}` : segment;

    const node = level[segment] || {
      title: getTitleCase(segment),
      path,
      count: 0,
      documents: [],
      children: {},
    };

    level[segment] = node;
    node.count += 1;

    // The last segment is the document itself, not another folder.
    if (index === segments.length - 1) {
      node.documents.push(doc);
    }

    level = node.children;
  }
};

export const buildFolderStructure = (
  documents: DocumentData[],
): Record<string, FolderNode> => {
  const folderStructure: Record<string, FolderNode> = {};

  for (const doc of documents) {
    processDocumentIntoStructure(doc, folderStructure);
  }

  // oxlint-disable-next-line roboto/no-known-value-widening -- the tree is keyed by slug segments known only at runtime; no narrower type exists to keep
  return folderStructure;
};
