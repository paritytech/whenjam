import { render } from 'svelte/server';
import { fetchProject } from '../assets/js/fetchProjects.js';

/**
 * @typedef {{ text: string }} TextNode
 * @typedef {{ tag: string, href?: string, children: InlineNode[] }} ElementNode
 * @typedef {TextNode | ElementNode} InlineNode
 */

const COMMENT = /<!--[\s\S]*?-->/g;
const CHECKBOX = /^\s*<input\b[^>]*>/;
const FIRST_PARAGRAPH = /<p>([\s\S]*?)<\/p>/;
const LIST_ITEM = /<(\/?)li\b[^>]*>/g;
const NESTED_LIST = /<(?:ul|ol)\b/;
const TOKEN = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|[^<]+/g;
const HREF = /\shref="([^"]*)"/;
const SAFE_HREF = /^(https?:\/\/|mailto:|\/|#)/;
const ENTITY = /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi;
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** Inline formatting that mdsvex makes from a single markdown line. */
const INLINE_TAGS = ['a', 'b', 'strong', 'i', 'em', 'code', 'del', 's', 'sub', 'sup'];

/** @type {Map<string, string>} */
const pages = new Map();

/** A project page's rendered HTML, rendered once per build. */
const pageHtml = (slug) => {
	if (!pages.has(slug)) pages.set(slug, render(fetchProject(slug).Content).body);
	return pages.get(slug);
};

/** The inner HTML of the `<li>` that starts at `start`, nested list items included. */
const innerItem = (html, start, fail) => {
	const open = html.indexOf('>', start) + 1;
	LIST_ITEM.lastIndex = open;
	let depth = 1;
	for (let tag = LIST_ITEM.exec(html); tag; tag = LIST_ITEM.exec(html)) {
		depth += tag[1] ? -1 : 1;
		if (depth === 0) return html.slice(open, tag.index);
	}
	fail(`its <li> at offset ${start} is not closed`);
};

/** Text with its character references decoded; Svelte escapes it again when it renders it. */
const decode = (text, fail) =>
	text.replace(ENTITY, (entity, ref) => {
		if (ref[0] !== '#') return NAMED[ref.toLowerCase()] ?? fail(`unknown entity ${entity}`);
		const hex = ref[1] === 'x' || ref[1] === 'X';
		const code = parseInt(ref.slice(hex ? 2 : 1), hex ? 16 : 10);
		return code <= 0x10ffff ? String.fromCodePoint(code) : fail(`${entity} is not a character`);
	});

/**
 * Parses rendered inline HTML from the project page `slug` into nodes. Only the inline tags
 * above and an `href` on links survive; anything else fails the build, so the chart never
 * inserts raw HTML.
 *
 * @returns {InlineNode[]}
 */
const parseInline = (html, slug, fail) => {
	/** @type {ElementNode} */
	const root = { tag: '', children: [] };
	const stack = [root];
	for (const [token, closing, name, attributes] of html.matchAll(TOKEN)) {
		const parent = stack.at(-1);
		if (!name) {
			parent.children.push({ text: decode(token, fail) });
			continue;
		}
		const tag = name.toLowerCase();
		if (!INLINE_TAGS.includes(tag)) fail(`it renders ${token}`);
		if (closing) {
			if (parent.tag !== tag) fail(`${token} closes <${parent.tag}>`);
			stack.pop();
			continue;
		}
		/** @type {ElementNode} */
		const element = { tag, children: [] };
		if (tag === 'a') {
			const href = decode(HREF.exec(attributes)?.[1] ?? '', fail);
			if (!SAFE_HREF.test(href)) fail(`it links to "${href}"`);
			element.href = href.startsWith('#') ? `/project/${slug}${href}` : href;
		}
		parent.children.push(element);
		stack.push(element);
	}
	if (stack.length > 1) fail(`<${stack.at(-1).tag}> is not closed`);
	return root.children;
};

/**
 * The text of the checklist item `#anchor` on a project page: the item's own line as rendered
 * on that page, without its checkbox, its comments, later paragraphs or any nested list. Inline
 * formatting and links are kept, and links within the page point at the project page. Fails
 * the build when the page has no such item.
 *
 * @param {string} slug
 * @param {string} anchor
 * @returns {InlineNode[] | undefined} Undefined when the item has no text of its own.
 */
export const checklistItem = (slug, anchor) => {
	const fail = (reason) => {
		throw new Error(
			`Checklist item #${anchor} in src/lib/projects/${slug}.md cannot be shown in the milestone panel: ${reason}`
		);
	};
	const html = pageHtml(slug);
	const start = html.search(new RegExp(`<li\\b[^>]*\\sid="${anchor}"`));
	if (start === -1) fail('the rendered page has no such item');
	const own = innerItem(html, start, fail).replace(COMMENT, '').split(NESTED_LIST)[0];
	const line = FIRST_PARAGRAPH.exec(own)?.[1] ?? own;
	const nodes = parseInline(line.replace(CHECKBOX, '').trim(), slug, fail);
	return nodes.length ? nodes : undefined;
};
