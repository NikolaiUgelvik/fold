"use client"

import { Button } from "@/components/ui/button"

export default function EditorError({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex max-w-lg flex-col items-start gap-4 p-6">
      <h1 className="text-xl font-semibold">Fold could not display the notebook</h1>
      <p>The editor stopped. Try again to open the last draft saved in this browser.</p>
      <Button onClick={retry}>Try again</Button>
    </main>
  )
}
