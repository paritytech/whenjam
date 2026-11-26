import source from '../milestones.md?raw';
import { parseMilestones } from './parseMilestones.js';
import { projectSource } from '../assets/js/fetchProjects.js';
import { layoutMilestones } from './layoutMilestones.js';
import { checklistItem } from './checklistItems.js';

const TASK = /^\s*[-*+]\s+\[[ xX]\]\s/;
const PROJECT_LINK = /^\/project\/([a-z0-9-]+)#([A-Za-z0-9-]+)$/;

/** The project page and checklist item a milestone links to, if it links to one. */
const projectTarget = (id, href, slug) => {
	if (href === undefined) return slug ? { slug, anchor: id } : undefined;
	const match = PROJECT_LINK.exec(href);
	return match ? { slug: match[1], anchor: match[2] } : undefined;
};

/**
 * Fails the build when a milestone links to a checklist item that does not exist: the project
 * page has no checklist item whose first line ends with the `<!-- #anchor -->` marker.
 */
const checkAnchor = (id, { slug, anchor }) => {
	const marker = new RegExp(`<!--\\s*#${anchor}\\s*-->\\s*$`);
	const lines = projectSource(slug)?.split('\n') ?? [];
	if (!lines.some((line) => TASK.test(line) && marker.test(line))) {
		throw new Error(
			`Milestone "${id}" links to project "${slug}", but src/lib/projects/${slug}.md has no checklist item ending with <!-- #${anchor} -->`
		);
	}
};

/**
 * The home page milestone chart, read from `milestones.md` and laid out at build time, as
 * props for <MilestoneChart>. Positions are in px from the chart's top left corner.
 *
 * A box or milestone has a `slug` only when its project has a page; a milestone's `href` is
 * the URL from its `click` line, used as written. A milestone that links to a checklist item
 * has that item's text in `item`, as inline nodes, and the item's page in `target`.
 * Milestones are in left-to-right order.
 *
 * @param {{ slug: string }[]} projects The project pages.
 */
export const milestoneChart = (projects) => {
	const parsed = parseMilestones(source);
	const page = (slug) => (projects.some((p) => p.slug === slug) ? slug : undefined);
	const name = (slug) => parsed.projects.find((p) => p.slug === slug)?.name;

	const milestones = parsed.milestones.map((m) => {
		const href = parsed.links.get(m.id);
		const target = projectTarget(m.id, href, page(m.project));
		if (!target) return m;
		checkAnchor(m.id, target);
		return { ...m, target, item: checklistItem(target.slug, target.anchor) };
	});

	const layout = layoutMilestones(milestones, parsed.projects, parsed.edges);

	return {
		label: 'JAM milestones',
		width: layout.width,
		height: layout.height,
		boxes: layout.boxes.map(({ slug, ...box }) => ({
			...box,
			id: slug,
			name: name(slug),
			slug: page(slug)
		})),
		milestones: milestones
			.map(({ project, ...m }) => ({
				...m,
				...layout.nodes.get(m.id),
				project: name(project),
				slug: page(project),
				href: parsed.links.get(m.id)
			}))
			.sort((a, b) => a.x - b.x || a.y - b.y),
		edges: layout.edges
	};
};
