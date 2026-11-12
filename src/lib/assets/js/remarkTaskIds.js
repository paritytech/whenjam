/**
 * The marker that gives a checklist item an id: an HTML comment at the end of the item's first
 * line, `<!-- #spec-gp-0-8-1 -->`. A comment stays invisible when GitHub renders the markdown,
 * and `{#id}` attribute syntax is not an option because mdsvex reads braces as Svelte.
 */
const MARKER = /[ \t]*<!--[ \t]*#([A-Za-z0-9-]+)[ \t]*-->[ \t]*$/;

/** Takes the marker off the end of an html node's first line, returning its id. */
const takeMarker = (node) => {
	const [first, ...rest] = node.value.split('\n');
	const match = MARKER.exec(first);
	if (!match) return undefined;
	node.value = [first.slice(0, match.index), ...rest].join('\n');
	return match[1];
};

/**
 * Moves an item's id marker, if it has one, onto the item itself.
 *
 * Usually the marker is an html node of its own in the item's paragraph. When the item's text
 * starts with an inline tag (`<b>`, `<code>`, ...), mdsvex instead parses the whole item as a
 * single html node, so the marker ends that node's first line.
 */
const tagItem = (item) => {
	for (const child of item.children ?? []) {
		const inline = child.type === 'paragraph';
		for (const node of inline ? child.children : [child]) {
			if (node.type !== 'html') continue;
			const id = takeMarker(node);
			if (!id) continue;
			if (inline && !node.value.trim()) child.children.splice(child.children.indexOf(node), 1);
			item.data = { ...item.data, hProperties: { ...item.data?.hProperties, id } };
			return;
		}
	}
};

const walk = (node) => {
	if (node.type === 'listItem' && typeof node.checked === 'boolean') tagItem(node);
	for (const child of node.children ?? []) walk(child);
};

/**
 * Remark plugin: gives checklist items an `id` from their `<!-- #id -->` marker, so pages can
 * link straight to one (`/project/polkajam#spec-gp-0-8-1`). The marker is removed.
 */
export const remarkTaskIds = () => walk;
