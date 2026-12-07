"use client";

import { cn } from "@workspace/tailwind-config/utils";
import { Input } from "@workspace/ui/components/input";
import { LoaderCircle, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { JSX, SubmitEvent } from "react";

import { MAX_SEARCH_LENGTH } from "@/lib/blog-search-query";

const SEARCH_DELAY_MS = 500;

/** `/blog` with the new `q` (or none), keeping the category and dropping the page. */
function searchHref(next: string): string {
  const params = new URLSearchParams(globalThis.location.search);
  params.delete("page");

  if (next) {
    params.set("q", next);
  } else {
    params.delete("q");
  }

  return params.toString() ? `/blog?${params}` : "/blog";
}

/** The box's text, debounced into the URL's `q`. */
function useBlogSearch(query: string) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | 0>(0);
  const [value, setValue] = useState(query);
  const [syncedQuery, setSyncedQuery] = useState(query);
  const [isSearching, startSearch] = useTransition();

  // useState ignores new props after mount, so copy a new URL q into the box.
  if (query !== syncedQuery && !isSearching) {
    setSyncedQuery(query);
    setValue(query);
  }

  const search = (text: string) => {
    globalThis.clearTimeout(searchTimer.current);
    const next = text.trim();

    if (next === syncedQuery) {
      return;
    }

    setSyncedQuery(next);
    const href = searchHref(next);
    startSearch(() => router.push(href, { scroll: false }));
  };

  const handleChange = (text: string) => {
    setValue(text);
    globalThis.clearTimeout(searchTimer.current);
    searchTimer.current = globalThis.setTimeout(() => {
      if (inputRef.current?.value === text) {
        search(text);
      }
    }, SEARCH_DELAY_MS);
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    search(value);
  };

  const handleClear = () => {
    setValue("");
    inputRef.current?.focus();
    search("");
  };

  return {
    inputRef,
    value,
    isSearching,
    handleChange,
    handleSubmit,
    handleClear,
  };
}

/** The search icon (a spinner while searching), the input and its clear button. */
function SearchField({
  placeholder,
  search,
}: Readonly<{
  placeholder: string;
  search: ReturnType<typeof useBlogSearch>;
}>) {
  const { inputRef, value, isSearching, handleChange, handleClear } = search;
  const Icon = isSearching ? LoaderCircle : Search;

  return (
    <div className="relative">
      <Icon
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground",
          isSearching && "animate-spin motion-reduce:animate-none",
        )}
      />

      <Input
        className="h-auto rounded-none border-border bg-transparent py-1.5 pr-10 pl-9.5 text-sm shadow-none [&::-webkit-search-cancel-button]:appearance-none"
        autoComplete="off"
        enterKeyHint="search"
        id="blog-search-input"
        maxLength={MAX_SEARCH_LENGTH}
        name="q"
        onChange={(event) => handleChange(event.target.value)}
        placeholder={placeholder}
        ref={inputRef}
        type="search"
        value={value}
      />

      {value ? (
        <button
          aria-label="Clear search"
          className="focus-ring absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground transition-colors hover:text-foreground"
          onClick={handleClear}
          type="button"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

export function SearchInput({
  className,
  placeholder,
  query,
  category,
}: {
  className?: string;
  placeholder: string;
  query: string;
  category: string;
}): JSX.Element {
  const search = useBlogSearch(query);

  return (
    <form
      action="/blog"
      className={cn("w-full max-w-sm", className)}
      onSubmit={search.handleSubmit}
    >
      {category ? (
        <input name="category" type="hidden" value={category} />
      ) : null}
      <label className="sr-only" htmlFor="blog-search-input">
        {placeholder}
      </label>

      <SearchField placeholder={placeholder} search={search} />

      <output className="sr-only">
        {search.isSearching ? "Searching…" : ""}
      </output>
    </form>
  );
}
