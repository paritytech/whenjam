import ELK from 'elkjs/lib/elk.bundled.js';
import {
	ICON,
	LABEL_GAP,
	LABEL_LINE,
	LEGEND_LEFT,
	LEGEND_PADDING
} from '../assets/js/milestoneGeometry.js';

/**
 * Text widths, in px per character, are estimated from the character count, as no fonts can
 * be measured at build time. Both are uppercase Unbounded: labels at 11px and box legends at
 * 10px. Measured titles average 8.6-9.9px; the estimates sit at the wide end so a label never
 * runs past its node.
 */
const LABEL_CHAR = 9.6;
const LEGEND_CHAR = 9;
/** Labels are wrapped to about this many characters a line, at most three lines, to keep the chart narrow. */
const LABEL_WRAP = 10;
const LABEL_LINES = 3;

/** Room inside a box: the legend straddles the top border. */
const BOX_PADDING = '[top=18,left=6,bottom=6,right=6]';

/** Spacing, in px, set on every level because ELK reads it from each node's own parent. */
const SPACING = {
	'elk.spacing.nodeNode': '12',
	'elk.layered.spacing.nodeNodeBetweenLayers': '14',
	'elk.spacing.edgeNode': '8',
	'elk.spacing.edgeEdge': '6',
	'elk.layered.spacing.edgeNodeBetweenLayers': '8',
	'elk.layered.spacing.edgeEdgeBetweenLayers': '6'
};

const OPTIONS = {
	'elk.algorithm': 'layered',
	'elk.direction': 'RIGHT',
	'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
	'elk.edgeRouting': 'ORTHOGONAL',
	'elk.layered.layering.strategy': 'LONGEST_PATH_SOURCE',
	'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
	'elk.json.shapeCoords': 'ROOT',
	'elk.json.edgeCoords': 'ROOT',
	'elk.padding': '[top=6,left=6,bottom=6,right=6]',
	...SPACING
};

const round = (n) => Math.round(n * 100) / 100;
const longest = (lines) => Math.max(...lines.map((line) => line.length));

/** `words` broken into `count` lines, keeping the longest line as short as possible. */
const balance = (words, count) => {
	if (count === 1) return [words.join(' ')];
	let best = [];
	for (let k = 1; k <= words.length - count + 1; k++) {
		const lines = [words.slice(0, k).join(' '), ...balance(words.slice(k), count - 1)];
		if (!best.length || longest(lines) < longest(best)) best = lines;
	}
	return best;
};

/** A label's lines, broken between words. */
const wrap = (title) => {
	const words = title.split(' ');
	return balance(words, Math.min(words.length, LABEL_LINES, Math.ceil(title.length / LABEL_WRAP)));
};

/**
 * A milestone's layout node: its icon, plus its label when it shows one, so that arrows never
 * cross the label. Every edge in or out goes through one port at the icon's vertical middle,
 * so arrows into a milestone share one arrowhead.
 */
const node = (m, lines) => {
	const width = lines.length ? ICON + LABEL_GAP + Math.ceil(longest(lines) * LABEL_CHAR) : ICON;
	const height = Math.max(ICON, lines.length * LABEL_LINE);
	const port = (side, x) => ({
		id: `${m.id}:${side}`,
		x,
		y: height / 2,
		width: 0,
		height: 0,
		layoutOptions: { 'elk.port.side': side }
	});
	return {
		id: m.id,
		width,
		height,
		layoutOptions: { 'elk.portConstraints': 'FIXED_POS' },
		ports: [port('WEST', 0), port('EAST', width)]
	};
};

/** Narrowest box that still fits its legend on the top border. */
const boxWidth = (name) =>
	2 * LEGEND_LEFT + 2 * LEGEND_PADDING + Math.ceil(name.length * LEGEND_CHAR);

/**
 * Lays out the milestone graph with ELK's layered algorithm: dependencies run left to right,
 * and each project's milestones sit in one box that edges may cross.
 *
 * Children are given in source order, which ELK keeps where it costs no crossings.
 * Every coordinate returned is in px from the chart's top left corner; a milestone's is that of
 * its icon, with its label's `lines` (none unless it is labelled) to the right.
 *
 * @param {{ id: string, title: string, labelled: boolean, project?: string }[]} milestones
 * @param {{ slug: string, name: string }[]} projects
 * @param {{ from: string, to: string }[]} edges
 */
export const layoutMilestones = async (milestones, projects, edges) => {
	const labels = new Map(milestones.map((m) => [m.id, m.labelled ? wrap(m.title) : []]));
	const leaf = (m) => node(m, labels.get(m.id));
	const box = (project) => ({
		id: `project:${project.slug}`,
		layoutOptions: {
			...SPACING,
			'elk.padding': BOX_PADDING,
			'elk.nodeSize.constraints': 'MINIMUM_SIZE',
			'elk.nodeSize.minimum': `(${boxWidth(project.name)}, 0)`
		},
		children: milestones.filter((m) => m.project === project.slug).map(leaf)
	});

	const children = [];
	for (const m of milestones) {
		if (m.project === undefined) children.push(leaf(m));
		else if (!children.some((c) => c.id === `project:${m.project}`)) {
			children.push(box(projects.find((p) => p.slug === m.project)));
		}
	}

	const graph = await new ELK().layout({
		id: 'root',
		layoutOptions: OPTIONS,
		children,
		edges: edges.map((e, i) => ({
			id: `edge:${i}`,
			sources: [`${e.from}:EAST`],
			targets: [`${e.to}:WEST`]
		}))
	});

	/** @type {Map<string, { x: number, y: number, width: number, height: number }>} */
	const shapes = new Map();
	const collect = (n) => {
		shapes.set(n.id, { x: round(n.x), y: round(n.y), width: round(n.width), height: n.height });
		n.children?.forEach(collect);
	};
	graph.children.forEach(collect);

	return {
		width: Math.ceil(graph.width),
		height: Math.ceil(graph.height),
		boxes: projects
			.filter((p) => shapes.has(`project:${p.slug}`))
			.map((p) => {
				const { x, y, width, height } = shapes.get(`project:${p.slug}`);
				return { slug: p.slug, x, y, width, height: round(height) };
			}),
		nodes: new Map(
			milestones.map((m) => {
				const { x, y, height } = shapes.get(m.id);
				return [m.id, { x, y: round(y + (height - ICON) / 2), lines: labels.get(m.id) }];
			})
		),
		edges: graph.edges.map((e, i) => {
			const [section] = e.sections;
			const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint];
			return { ...edges[i], points: points.map((p) => [round(p.x), round(p.y)]) };
		})
	};
};
