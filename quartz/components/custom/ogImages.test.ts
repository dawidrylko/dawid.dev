import test, { describe } from "node:test"
import assert from "node:assert"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { Fragment, h, VNode } from "preact"
import { withValidImageTags } from "../../plugins/emitters/ogImages"

const output = "public"
const missing = !existsSync(join(output, "index.html"))

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return htmlFiles(path)
    return entry.name.endsWith(".html") ? [path] : []
  })
}

function typeFor(content: string): string | undefined {
  const head = h(Fragment, null, h("meta", { property: "og:image:type", content } as object))
  const children = withValidImageTags(head).props.children
  return ([children].flat() as VNode<{ content?: string }>[])[0].props.content
}

describe("withValidImageTags", () => {
  test("turns an extension into a media type", () => {
    assert.equal(typeFor("image/.webp"), "image/webp")
    assert.equal(typeFor("image/.jpg"), "image/jpeg")
    assert.equal(typeFor("image/.JPG"), "image/jpeg")
    assert.equal(typeFor("image/png"), "image/png")
  })

  test("throws when upstream stops emitting the type", () => {
    const head = h(Fragment, null, h("meta", { property: "og:image", content: "a.webp" } as object))
    assert.throws(() => withValidImageTags(head), /no longer emits og:image:type/)
  })

  test("puts the image before the properties that describe it", () => {
    const meta = (property: string) => h("meta", { property, content: "image/png" } as object)
    const size = h(Fragment, null, meta("og:image:width"), meta("og:image:height"))
    const head = h(Fragment, null, size, meta("og:image"), meta("og:image:type"))
    const children = [withValidImageTags(head).props.children].flat() as VNode<{
      property?: string
    }>[]
    assert.deepEqual(
      children.map((child) => child.props.property ?? "size"),
      ["og:image", "size", "og:image:type"],
    )
  })
})

describe("branding files", () => {
  const pngSize = (name: string) => {
    const file = readFileSync(join("quartz", "static", name))
    assert.equal(file.toString("latin1", 1, 4), "PNG", `${name} is not a PNG file`)
    return [file.readUInt32BE(16), file.readUInt32BE(20)]
  }

  test("the default share image is a PNG of the size the pages declare", () => {
    assert.deepEqual(pngSize("og-image.png"), [1200, 630])
  })

  test("the icon is a PNG, which the share cards need to draw it", () => {
    pngSize("icon.png")
  })
})

describe("built output", { skip: missing ? "run `npx quartz build` first" : false }, () => {
  test("every page has one share image, followed by its properties and a valid type", () => {
    let checked = 0
    for (const page of htmlFiles(output)) {
      const html = readFileSync(page, "utf8")
      const images = [...html.matchAll(/<meta property="og:image" content="[^"]*\.([a-z]+)"/gi)]
      if (images.length === 0) continue
      checked++
      assert.equal(images.length, 1, `${page} declares ${images.length} share images`)
      const before = html.slice(0, images[0].index).match(/property="og:image:[a-z_]+"/)
      assert.equal(before, null, `${page} has ${before?.[0]} before og:image`)
      const extension = images[0][1].toLowerCase()
      const type = html.match(/<meta property="og:image:type" content="([^"]*)"/)?.[1]
      assert.equal(type, `image/${extension === "jpg" ? "jpeg" : extension}`, page)
    }
    assert.ok(checked > 10, `only ${checked} page(s) with a share image`)
  })
})
