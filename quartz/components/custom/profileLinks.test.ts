import test, { describe } from "node:test"
import assert from "node:assert"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { GITHUB_URL, LINKEDIN_URL, X_URL } from "./profileLinks"

const output = "public"
const missing = !existsSync(join(output, "index.html"))

describe("profile links", () => {
  test("use the form each host serves without a redirect", () => {
    assert.equal(new URL(X_URL).host, "x.com")
    assert.ok(!LINKEDIN_URL.endsWith("/"), "LinkedIn redirects the trailing-slash form")
    assert.ok(!GITHUB_URL.endsWith("/"))
  })
})

describe("built output", { skip: missing ? "run `npx quartz build` first" : false }, () => {
  test("the footer links the profiles without a redirect", () => {
    const html = readFileSync(join(output, "index.html"), "utf8")
    for (const url of [GITHUB_URL, LINKEDIN_URL, X_URL]) {
      assert.ok(html.includes(`href="${url}"`), `footer misses ${url}`)
    }
    assert.ok(
      !html.includes("linkedin.com/in/dawidrylko/"),
      "footer links the redirecting LinkedIn form",
    )
    assert.ok(
      !html.includes("twitter.com/dawidrylko"),
      "footer links the redirecting twitter.com host",
    )
  })
})
