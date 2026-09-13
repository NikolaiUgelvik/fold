import { useEffect, useMemo, useState } from "react"
import type { ArtworkSelection } from "./artwork-editor"

export function usePageSelection(totalPages: number) {
  const [raw, setSelection] = useState({ pages: [1], currentPage: 1 })
  const [editingDefaults, setEditingDefaults] = useState(false)
  const [artworkSelection, setArtworkSelection] = useState<ArtworkSelection>(null)
  const [artworkAspectRatioLocked, setArtworkAspectRatioLocked] = useState(true)
  const selection = useMemo(() => {
    const currentPage = Math.min(raw.currentPage, totalPages)
    const pages = raw.pages.filter((page) => page <= totalPages)
    return { currentPage, pages: pages.length ? pages : [currentPage] }
  }, [raw, totalPages])
  useEffect(() => {
    if (selection.currentPage !== raw.currentPage || selection.pages.length !== raw.pages.length)
      setSelection(selection)
  }, [selection, raw])
  function select(pages: number[], currentPage: number) {
    setArtworkSelection(null)
    setSelection({ pages, currentPage })
    setEditingDefaults(false)
  }
  function editDefaults() {
    setArtworkSelection(null)
    setEditingDefaults(true)
  }
  return {
    ...selection,
    editingDefaults,
    editDefaults,
    select,
    artworkSelection,
    setArtworkSelection,
    artworkAspectRatioLocked,
    setArtworkAspectRatioLocked,
  }
}
