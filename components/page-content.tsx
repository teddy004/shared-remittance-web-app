"use client"

import type { ReactNode } from "react"

/**
 * Works around a React hydration bug (seen with Next.js 15.5.4 and 15.5.31).
 *
 * If a page's script is still loading when React starts, React pauses and then
 * resumes at the nearest component. When that is an HTML element such as
 * <main>, it resumes from the wrong place and reports error #418. Wrapping
 * the page in a component gives React a safe place to resume.
 */
export function PageContent({ children }: { children: ReactNode }) {
  return children
}
