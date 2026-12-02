"use client";
import { useEffect, useRef } from "react";
export function PageHeading({ children }: { children: React.ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <h1 ref={heading} tabIndex={-1}>{children}</h1>;
}
