// Turns a README (Markdown) into a page that looks like GitHub's README view,
// for scripts/capture.mjs to screenshot like any website. Every part a
// narration might point at gets a stable id, so captures.json can mark it
// and the element list shows it:
//
//   #<slug>           a heading, with GitHub's anchor slug ("## Quick start" -> #quick-start)
//   #section-<slug>   that heading plus everything under it, up to the next
//                     heading of the same or a higher level
//   #code-1, #code-2  code blocks, in order (#table-1 ... for tables,
//                     #list-1 ... for top-level lists, #quote-1 ... for quotes)
//   #readme           the whole rendered README
//
// Relative links and images resolve against the README's own folder (or URL).
// Scripts in the README never run (the page's CSP allows only its own script).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Marked } from "marked";

/** GitHub's heading anchor: lower case, punctuation dropped, spaces to dashes. */
export const slug = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s/g, "-");

/** Read the Markdown from a repo-relative path, an absolute path or an http(s) URL. */
export async function loadReadme(src, root) {
  if (/^https?:/i.test(src)) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`readme ${src}: HTTP ${res.status}`);
    return { text: await res.text(), base: new URL(".", src).href, file: null };
  }
  const file = path.resolve(root, src);
  if (!fs.existsSync(file)) throw new Error(`readme not found: ${file}`);
  return { text: fs.readFileSync(file, "utf8"), base: pathToFileURL(path.dirname(file) + path.sep).href, file };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** The README as a complete HTML page. `title` shows in the page's header bar. */
export function readmeHtml(markdown, { base, title = "README.md" } = {}) {
  const used = new Map();
  const unique = (s) => {
    const n = used.get(s) ?? 0;
    used.set(s, n + 1);
    return n ? `${s}-${n}` : s;
  };
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading({ tokens, depth, text }) {
        const id = unique(slug(text) || "section");
        return `<h${depth} id="${esc(id)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
    },
  });
  const body = marked.parse(markdown.replace(/^﻿/, ""));
  const nonce = Math.random().toString(36).slice(2);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="script-src 'nonce-${nonce}'">
<base href="${esc(base ?? "")}">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body>
<div class="box">
  <div class="bar" id="readme-bar"><span class="book"></span>${esc(title)}</div>
  <article class="markdown-body" id="readme">
${body}
  </article>
</div>
<script nonce="${nonce}">(${structure.toString()})();</script>
</body>
</html>
`;
}

// Runs in the page: wraps each heading and what follows it in a <section>,
// and numbers code blocks, tables, top-level lists and quotes.
function structure() {
  const article = document.getElementById("readme");
  const open = []; // [{ level, section }]
  for (const node of [...article.childNodes]) {
    const m = node.nodeType === 1 && /^H([1-6])$/.exec(node.tagName);
    if (m) {
      const level = Number(m[1]);
      while (open.length && open[open.length - 1].level >= level) open.pop();
      const section = document.createElement("section");
      if (node.id) section.id = `section-${node.id}`;
      const parent = open.length ? open[open.length - 1].section : article;
      if (parent === article) article.insertBefore(section, node);
      else parent.appendChild(section);
      section.appendChild(node);
      open.push({ level, section });
    } else if (open.length) {
      open[open.length - 1].section.appendChild(node);
    }
  }
  // Numbered, and named by their first words so the element list says which is which.
  const number = (selector, prefix) =>
    document.querySelectorAll(selector).forEach((el, i) => {
      if (!el.id) el.id = `${prefix}-${i + 1}`;
      const first = (el.querySelector("li, th, td, p") ?? el).textContent.trim().split("\n")[0].replace(/\s+/g, " ");
      if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", `${prefix}: ${first.slice(0, 48)}`);
    });
  number("#readme pre", "code");
  number("#readme table", "table");
  number("#readme section > ul, #readme section > ol, #readme > ul, #readme > ol", "list");
  number("#readme blockquote", "quote");
}

// GitHub's README look, light and dark (follows colorScheme in captures.json).
const CSS = `
:root { --bg: #ffffff; --fg: #1f2328; --muted: #59636e; --border: #d1d9e0; --soft: #f6f8fa; --code: #818b981f; --link: #0969da; }
@media (prefers-color-scheme: dark) {
  :root { --bg: #0d1117; --fg: #f0f6fc; --muted: #9198a1; --border: #3d444d; --soft: #151b23; --code: #656c7633; --link: #4493f8; }
}
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--bg); color: var(--fg); }
body { font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; padding: 24px 32px 48px; }
.box { max-width: 1012px; margin: 0 auto; border: 1px solid var(--border); border-radius: 6px; }
.bar { display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-bottom: 1px solid var(--border); font-size: 14px; font-weight: 600; }
.book { width: 16px; height: 13px; border: 2px solid var(--muted); border-radius: 2px; }
.markdown-body { padding: 32px; word-wrap: break-word; }
.markdown-body > :first-child, .markdown-body section:first-child > :first-child { margin-top: 0; }
h1, h2, h3, h4, h5, h6 { margin: 24px 0 16px; font-weight: 600; line-height: 1.25; }
h1 { font-size: 2em; padding-bottom: .3em; border-bottom: 1px solid var(--border); }
h2 { font-size: 1.5em; padding-bottom: .3em; border-bottom: 1px solid var(--border); }
h3 { font-size: 1.25em; } h4 { font-size: 1em; } h5 { font-size: .875em; } h6 { font-size: .85em; color: var(--muted); }
p, ul, ol, blockquote, table, pre, details { margin: 0 0 16px; }
a { color: var(--link); text-decoration: none; }
ul, ol { padding-left: 2em; } li + li { margin-top: .25em; }
li > ul, li > ol { margin: .25em 0 0; }
input[type=checkbox] { margin: 0 .3em .2em -1.4em; vertical-align: middle; }
blockquote { padding: 0 1em; color: var(--muted); border-left: .25em solid var(--border); }
code { font: 85%/1.45 ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace; padding: .2em .4em; background: var(--code); border-radius: 6px; }
pre { padding: 16px; overflow: hidden; background: var(--soft); border-radius: 6px; }
pre code { padding: 0; background: none; font-size: 85%; white-space: pre; }
table { border-collapse: collapse; display: block; width: max-content; max-width: 100%; overflow: hidden; }
th, td { padding: 6px 13px; border: 1px solid var(--border); }
th { font-weight: 600; } tr:nth-child(2n) { background: var(--soft); }
img { max-width: 100%; vertical-align: middle; }
hr { height: .25em; margin: 24px 0; background: var(--border); border: 0; }
`;
