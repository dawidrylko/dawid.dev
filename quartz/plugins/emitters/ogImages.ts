import { cloneElement, isValidElement, toChildArray, VNode } from "preact"
import { QuartzEmitterPlugin } from "../types"
import { CustomOgImages } from "./ogImage"

type OgImagesOptions = Parameters<typeof CustomOgImages>[0]
type MetaProps = { property?: string; content?: string }

function imageType(content: string): string {
  const extension = content.replace(/^image\/\.?/, "").toLowerCase()
  return `image/${extension === "jpg" ? "jpeg" : extension}`
}

export function withValidImageType(head: VNode<any>): VNode<any> {
  let found = false
  const children = toChildArray(head.props.children).map((child) => {
    if (!isValidElement(child)) return child
    const { property, content } = child.props as MetaProps
    if (property !== "og:image:type" || !content) return child
    found = true
    return cloneElement(child as VNode<MetaProps>, { content: imageType(content) })
  })
  if (!found) {
    throw new Error("OgImages: upstream CustomOgImages no longer emits og:image:type")
  }
  return cloneElement(head, {}, ...children)
}

export const OgImages: QuartzEmitterPlugin<OgImagesOptions> = (opts) => {
  const upstream = CustomOgImages(opts)

  return {
    ...upstream,
    externalResources(ctx) {
      const resources = upstream.externalResources?.(ctx)
      return {
        ...resources,
        additionalHead: resources?.additionalHead?.map((head) =>
          typeof head === "function"
            ? (pageData) => withValidImageType(head(pageData) as VNode)
            : withValidImageType(head as VNode),
        ),
      }
    },
  }
}
