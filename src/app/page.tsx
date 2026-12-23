import { Editor } from "./editor"

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <noscript>
        Enable JavaScript to edit a notebook. Fold keeps your projects in this browser.
      </noscript>
      <Editor />
    </>
  )
}
