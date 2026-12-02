"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { PropsWithChildren, JSX } from "react";

export function Providers({ children }: PropsWithChildren): JSX.Element {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      disableTransitionOnChange
      enableColorScheme
      enableSystem
    >
      {children}
    </NextThemesProvider>
  );
}
