"use client"

import dynamic from "next/dynamic"

// Read the saved draft before the first editor render. A blank server draft
// would conflict with the browser copy and trigger the autosave effect.
const NotebookEditor = dynamic(() => import("@/App"), {
  ssr: false,
  loading: () => (
    <p className="p-4" role="status">
      Opening Fold…
    </p>
  ),
})

export function Editor() {
  return <NotebookEditor />
}
