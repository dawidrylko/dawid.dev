import test, { describe } from "node:test"
import assert from "node:assert"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const output = "public"
const missing = !existsSync(join(output, "index.html"))

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return htmlFiles(path)
    return entry.name.endsWith(".html") ? [path] : []
  })
}

describe("built output", { skip: missing ? "run `npx quartz build` first" : false }, () => {
  test("every share image declares the type its extension names", () => {
    let checked = 0
    for (const page of htmlFiles(output)) {
      const html = readFileSync(page, "utf8")
      const image = html.match(/<meta property="og:image" content="[^"]*\.([a-z]+)"/)?.[1]
      if (!image) continue
      checked++
      const type = html.match(/<meta property="og:image:type" content="([^"]*)"/)?.[1]
      assert.equal(type, `image/${image}`, page)
    }
    assert.ok(checked > 10, `only ${checked} page(s) with a share image`)
  })
})
