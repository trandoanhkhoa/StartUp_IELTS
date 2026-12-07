import { createElement, Fragment } from "react";
import { exerciseImageUrl } from "@/api/exerciseImageUrl.js";

const contentTags = new Set([
  "p", "div", "span", "strong", "b", "em", "i", "u", "br", "ul", "ol", "li",
  "h1", "h2", "h3", "h4", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
]);

const tableStructureTags = new Set(["table", "thead", "tbody", "tfoot", "tr"]);

export default function ListeningContent({ html, renderGap }) {
  if (!html) return null;

  const document = new DOMParser().parseFromString(html, "text/html");
  let gapIndex = 0;

  function renderNode(node, key) {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const tag = node.localName;
    if (["script", "style", "iframe", "object"].includes(tag)) return null;
    if (node.classList.contains("gap-placeholder")) {
      return <Fragment key={key}>{renderGap?.(gapIndex++) ?? node.textContent}</Fragment>;
    }

    if (tag === "img") {
      const src = node.getAttribute("src")?.trim();
      return /^(https?:\/\/|\/(?!\/))/i.test(src ?? "")
        ? <img key={key} src={exerciseImageUrl(src)} alt={node.getAttribute("alt") ?? ""} />
        : null;
    }

    const children = Array.from(node.childNodes)
      .filter((child) => !(
        tableStructureTags.has(tag) &&
        child.nodeType === Node.TEXT_NODE &&
        !child.textContent.trim()
      ))
      .map(renderNode);
    if (!contentTags.has(tag)) return <Fragment key={key}>{children}</Fragment>;

    const props = { key };
    if (tag === "td" || tag === "th") {
      props.colSpan = node.colSpan;
      props.rowSpan = node.rowSpan;
    }
    return createElement(tag, props, tag === "br" ? undefined : children);
  }

  return <>{Array.from(document.body.childNodes, renderNode)}</>;
}
