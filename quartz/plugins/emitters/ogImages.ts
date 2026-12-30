import { cloneElement, isValidElement, toChildArray, VNode } from "preact"
import { QuartzEmitterPlugin } from "../types"
import { CustomOgImages } from "./ogImage"

type OgImagesOptions = Parameters<typeof CustomOgImages>[0]
type MetaProps = { property?: string; content?: string }

export function withoutTypeDot(head: VNode<any>): VNode<any> {
  let found = false
  const children = toChildArray(head.props.children).map((child) => {
    if (!isValidElement(child)) return child
    const { property, content } = child.props as MetaProps
    if (property !== "og:image:type" || !content) return child
    found = true
    return cloneElement(child as VNode<MetaProps>, {
      content: content.replace("image/.", "image/"),
    })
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
            ? (pageData) => withoutTypeDot(head(pageData) as VNode)
            : withoutTypeDot(head as VNode),
        ),
      }
    },
  }
}
