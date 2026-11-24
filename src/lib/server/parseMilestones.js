/**
 * @typedef {Object} Milestone
 * @property {string} id `<kind>-<name>`; also the anchor of its checklist item.
 * @property {string} title
 * @property {string} kind The id's prefix, which picks the icon.
 * @property {boolean} done Has the `done` class: achieved.
 * @property {boolean} labelled Has the `labelled` class: show the title beside the icon.
 * @property {string} [project] Slug of the subgraph it is declared in.
 * @typedef {{ slug: string, name: string }} Project
 * @typedef {{ from: string, to: string }} Edge
 */

const FENCE_OPEN = /^\s*```\s*mermaid\b/;
const FENCE_CLOSE = /^\s*```\s*$/;
const HEADER = /^(flowchart|graph)\s+LR$/;
const IGNORED = /^(%%|classDef\s|direction\s)/;
const ID = /^[A-Za-z0-9]+(-[A-Za-z0-9]+)+$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const NODE = /^([^\s[]+)\["([^"]*)"\](?::::(\S+))?$/;
const SUBGRAPH = /^subgraph\s+(\S+)\s+\[(.*)\]$/;
const QUOTED = /^"([^"]*)"$/;
/** Characters that end an unquoted subgraph name early in Mermaid, breaking the diagram. */
const SPECIAL = /[()[\]{}|]/;
const ARROW = /\s+-->\s+/;
const AND = /\s+&\s+/;
const CLASS = /^class\s+(\S+)\s+(\S+)$/;
const CLICK = /^click\s+(\S+)\s+href\s+"([^"]*)"$/;
const CLASSES = ['done', 'labelled'];

const failAt = (line, text, reason) => {
	throw new Error(`Milestones line ${line}: ${reason}: "${text}"`);
};

/** Mermaid reads these as keywords when they are the first part of an id, breaking the diagram. */
const KEYWORDS = [
	'end',
	'style',
	'class',
	'classDef',
	'graph',
	'flowchart',
	'subgraph',
	'linkStyle',
	'interpolate',
	'click',
	'direction'
];

/** Why the first part of `id` cannot be used, if it cannot. */
const keywordStart = (id) => {
	const first = id.split('-')[0];
	return KEYWORDS.includes(first)
		? `"${id}" starts with "${first}", which Mermaid reads as a keyword`
		: undefined;
};

/** Why `id` is not a valid milestone id, if it is not. */
const badId = (id) =>
	ID.test(id)
		? keywordStart(id)
		: `"${id}" is not a valid id (letters and digits joined by single -)`;

/** A dependency cycle, if there is one: its nodes, the first repeated at the end, and the edge that closes it. */
const findCycle = (ids, edges) => {
	const next = new Map(ids.map((id) => [id, []]));
	for (const edge of edges) next.get(edge.from).push(edge);
	const state = new Map();
	const path = [];
	const visit = (id) => {
		state.set(id, 'open');
		path.push(id);
		for (const edge of next.get(id)) {
			if (state.get(edge.to) === 'open') {
				return { edge, nodes: [...path.slice(path.indexOf(edge.to)), edge.to] };
			}
			const cycle = state.has(edge.to) ? undefined : visit(edge.to);
			if (cycle) return cycle;
		}
		path.pop();
		state.set(id, 'closed');
		return undefined;
	};
	for (const id of ids) {
		const cycle = state.has(id) ? undefined : visit(id);
		if (cycle) return cycle;
	}
	return undefined;
};

/**
 * Reads the milestones from the first ```mermaid block in `source`: a Mermaid flowchart in the
 * subset described in `milestones.md`. Nodes are milestones, subgraphs are projects and edges
 * are dependencies.
 *
 * Throws on anything outside that subset, naming the line number in `source`, so a bad edit
 * fails the prerender instead of quietly dropping milestones. That includes edges to undeclared
 * nodes, edges inside a subgraph, nested subgraphs and dependency cycles.
 *
 * @param {string} source Markdown.
 * @returns {{ milestones: Milestone[], projects: Project[], edges: Edge[], links: Map<string, string> }}
 */
export const parseMilestones = (source) => {
	const lines = source.split('\n');
	const open = lines.findIndex((line) => FENCE_OPEN.test(line));
	if (open === -1) throw new Error('No ```mermaid block found');

	/** @type {Map<string, Milestone>} */
	const nodes = new Map();
	/** @type {Project[]} */
	const projects = [];
	/** @type {(Edge & { line: number, text: string })[]} */
	const edges = [];
	/** @type {Map<string, string>} */
	const links = new Map();
	/**
	 * Class and click lines, checked once every node is known.
	 * @type {{ ids: string[], cls?: 'done' | 'labelled', line: number, text: string }[]}
	 */
	const references = [];
	let header = false;
	/** @type {Project | undefined} */
	let project;
	let i = open + 1;

	for (; i < lines.length && !FENCE_CLOSE.test(lines[i]); i++) {
		const line = lines[i].trim();
		const fail = (reason) => failAt(i + 1, line, reason);
		if (!line || IGNORED.test(line)) continue;

		if (!header) {
			if (!HEADER.test(line)) fail('expected "flowchart LR" or "graph LR"');
			header = true;
			continue;
		}

		if (/^subgraph\s/.test(line)) {
			const subgraph = SUBGRAPH.exec(line);
			if (!subgraph) fail('expected subgraph <slug> [<Project name>]');
			if (project) fail('subgraphs cannot be nested');
			if (edges.length) fail('subgraphs go before the edges');
			const [, slug, label] = subgraph;
			if (!SLUG.test(slug)) {
				fail(`subgraph id "${slug}" is not a project slug (lowercase, joined by single -)`);
			}
			const keyword = keywordStart(slug);
			if (keyword) fail(keyword);
			if (projects.some((p) => p.slug === slug)) fail(`duplicate subgraph "${slug}"`);
			if (nodes.has(slug))
				fail(`"${slug}" is already a milestone id, and Mermaid would drop that node`);
			const quoted = QUOTED.exec(label);
			if (!quoted && (label.includes('"') || SPECIAL.test(label))) {
				fail(`quote a project name with " ( ) [ ] { } or |: subgraph ${slug} ["<Project name>"]`);
			}
			const name = (quoted ? quoted[1] : label).trim();
			if (!name) fail('empty project name');
			project = { slug, name };
			projects.push(project);
			continue;
		}

		if (line === 'end') {
			if (!project) fail('"end" without a subgraph');
			project = undefined;
			continue;
		}

		const node = NODE.exec(line);
		if (node) {
			const [, id, title, cls] = node;
			const bad = badId(id);
			if (bad) fail(bad);
			if (!title.trim()) fail('empty title');
			if (edges.length) fail('nodes go before the edges');
			if (nodes.has(id)) fail(`duplicate id "${id}"`);
			if (projects.some((p) => p.slug === id)) {
				fail(`"${id}" is already a subgraph id, and Mermaid would drop the node`);
			}
			if (cls !== undefined && !CLASSES.includes(cls)) {
				fail(`unknown class "${cls}" (one :::done or :::labelled; use a class line for both)`);
			}
			nodes.set(id, {
				id,
				title: title.trim(),
				kind: id.split('-')[0],
				done: cls === 'done',
				labelled: cls === 'labelled',
				project: project?.slug
			});
			continue;
		}

		if (line.includes('-->')) {
			if (project) fail('edges go after all subgraphs, outside them');
			const groups = line.split(ARROW).map((group) => group.split(AND));
			const joined = 'expected ids joined by " --> " and " & ", with spaces around each';
			if (groups.length < 2 || groups.flat().some((id) => /\s|&|-->/.test(id))) fail(joined);
			for (const id of groups.flat()) {
				const bad = badId(id);
				if (bad) fail(bad);
				if (!nodes.has(id)) fail(`"${id}" is not a declared milestone`);
			}
			for (let g = 1; g < groups.length; g++) {
				for (const from of groups[g - 1]) {
					for (const to of groups[g]) {
						if (edges.some((e) => e.from === from && e.to === to)) {
							fail(`duplicate edge ${from} --> ${to}`);
						}
						edges.push({ from, to, line: i + 1, text: line });
					}
				}
			}
			continue;
		}

		const cls = CLASS.exec(line);
		if (cls) {
			const [, ids, name] = cls;
			if (!CLASSES.includes(name)) fail(`unknown class "${name}"`);
			references.push({ ids: ids.split(','), cls: name, line: i + 1, text: line });
			continue;
		}

		const click = CLICK.exec(line);
		if (click) {
			const [, id, href] = click;
			links.set(id, href);
			references.push({ ids: [id], line: i + 1, text: line });
			continue;
		}

		if (/^[^\s[]+\[/.test(line)) fail('a node is <id>["<Title>"], with the title in double quotes');
		fail('not part of the Mermaid subset the site reads');
	}

	if (!header) throw new Error('The ```mermaid block has no "flowchart LR" header');
	if (project) failAt(i + 1, lines[i]?.trim() ?? '', `subgraph "${project.slug}" has no "end"`);

	for (const { ids, cls, line, text } of references) {
		for (const id of ids) {
			if (!nodes.has(id)) failAt(line, text, `"${id}" is not a declared milestone`);
			if (cls) nodes.get(id)[cls] = true;
		}
	}

	const cycle = findCycle([...nodes.keys()], edges);
	if (cycle) {
		failAt(cycle.edge.line, cycle.edge.text, `dependency cycle ${cycle.nodes.join(' --> ')}`);
	}

	return {
		milestones: [...nodes.values()],
		projects,
		edges: edges.map(({ from, to }) => ({ from, to })),
		links
	};
};
