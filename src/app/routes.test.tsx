import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import test from "node:test"
import { renderToStaticMarkup } from "react-dom/server"
import EditorError from "./error"
import NotFound from "./not-found"
import Home from "./page"

test("the static home page offers a skip link and waits for browser storage", () => {
  const html = renderToStaticMarkup(<Home />)
  assert.match(html, /href="#main-content">Skip to main content/)
  assert.match(html, /Enable JavaScript/)
  assert.doesNotMatch(html, /id="workspace-name"/)
})

test("a missing page links back to the notebook editor", () => {
  const html = renderToStaticMarkup(<NotFound />)
  assert.match(html, /<h1[^>]*>Page not found/)
  assert.match(html, /href="\/"[^>]*>Open Fold/)
})

test("the error page offers a way to recover the browser draft", () => {
  const html = renderToStaticMarkup(<EditorError retry={() => {}} />)
  assert.match(html, /last draft saved in this browser/)
  assert.match(html, /<button[^>]*>Try again/)
})

test("the document uses English and supports the system color scheme", async (t) => {
  // Next compiles stylesheet and font imports. Node only needs their interface here.
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.endsWith(".css")) return { url: "data:text/javascript,", shortCircuit: true }
      if (specifier === "next/font/local") {
        return { url: "data:text/javascript,export default options => options", shortCircuit: true }
      }
      return nextResolve(specifier, context)
    },
  })
  t.after(() => hooks.deregister())
  const { default: Layout, metadata, viewport } = await import("./layout")
  const html = renderToStaticMarkup(
    <Layout>
      <p>Notebook</p>
    </Layout>,
  )
  assert.match(html, /<html lang="en"/)
  assert.match(html, /<body><p>Notebook<\/p><\/body>/)
  assert.match(String(metadata.title), /Fold/)
  assert.equal(viewport.colorScheme, "light dark")
})
