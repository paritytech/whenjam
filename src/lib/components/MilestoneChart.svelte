<!--
	A milestone chart: one icon per milestone, project boxes around them, and arrows from each
	milestone to the ones that depend on it. Positions come from the build-time layout
	(src/lib/server/layoutMilestones.js), in px from the chart's top left corner; they are drawn
	in rem so the chart scales with the text. Boxes are drawn relative to their own left edge, so a
	legend's `legendX` is from the box's left border.

	The icon shows the milestone's kind, filled in once it is done; a labelled milestone also
	shows its title beside the icon. Every milestone can be focused to show its title in a
	tooltip, and selected to show its details in the panel below the chart: its project, kind and
	state, the text of its checklist item, and a link to that item on its project's page, or to
	its own `href` (treated as external to the app). Every panel is in the prerendered HTML; only
	the selected one is shown.

	Links to a checklist item do a full page load: the client router changes the URL without
	setting `:target`, and scrolls while the page transition still shows the old page, so the
	item would be neither highlighted nor in view.
-->
<script>
	import { resolve } from '$app/paths';
	import MilestoneIcon from '#lib/components/MilestoneIcon.svelte';
	import {
		ICON,
		LABEL_GAP,
		LABEL_LINE,
		LABEL_FONT,
		LABEL_TRACKING,
		LEGEND_FONT,
		LEGEND_TRACKING,
		LEGEND_PADDING
	} from '#lib/assets/js/milestoneGeometry.js';

	/**
	 * @typedef {{ id: string, name: string, slug?: string, x: number, y: number, width: number, height: number, legendX: number }} Box
	 * @typedef {Object} Milestone
	 * @property {string} id Also the anchor of its checklist item on the project page.
	 * @property {string} title
	 * @property {string} kind A key of `kinds`; anything else is drawn as a circle.
	 * @property {boolean} done
	 * @property {string[]} lines The label beside the icon, if any.
	 * @property {number} x Left of the icon.
	 * @property {number} y Top of the icon.
	 * @property {string} [project] Project name.
	 * @property {string} [slug] Project page.
	 * @property {string} [href]
	 * @property {{ slug: string, anchor: string }} [target] The checklist item it links to.
	 * @property {InlineNode[]} [item] The checklist item's text.
	 * @typedef {{ text: string } | { tag: string, href?: string, children: InlineNode[] }} InlineNode
	 * @typedef {{ from: string, to: string, points: [number, number][] }} Edge
	 * @typedef {Object} Props
	 * @property {number} width
	 * @property {number} height
	 * @property {Box[]} boxes
	 * @property {Milestone[]} milestones Left to right; also the focus order.
	 * @property {Edge[]} edges Each through its bend points, ending at the target's icon.
	 * @property {string} [label] Accessible name for the chart.
	 */

	/** @type {Props} */
	let { width, height, boxes, milestones, edges, label = 'Milestones' } = $props();

	/** Hit area around each icon, in px. */
	const MARK = 32;
	/** Estimated tooltip width per character, in px, only used to keep it inside the chart. */
	const TOOLTIP_CHAR = 7.2;
	/** Arrowhead length and half width, in px. */
	const ARROW = 6;
	const ARROW_HALF = 3.5;

	const rem = (px) => `${px / 16}rem`;

	/** @type {string | undefined} */
	let selected = $state();

	const toggle = (id) => {
		selected = selected === id ? undefined : id;
	};

	/** @type {HTMLElement | undefined} */
	let figure = $state();
	/** @type {HTMLElement | undefined} */
	let panel = $state();

	/**
	 * Clears the selection. Focus inside the panel goes back to the selected mark first, as the
	 * panel content holding it is about to be hidden.
	 */
	const clearOnEscape = (event) => {
		if (event.defaultPrevented || event.key !== 'Escape' || !selected) return;
		if (panel?.contains(document.activeElement)) {
			figure?.querySelector('.milestones__mark[aria-pressed="true"]')?.focus();
		}
		selected = undefined;
	};

	/** Panel heading: project, title and state, e.g. "Parachain Service: Working proof of concept · Achieved". */
	const headingOf = (m) =>
		`${m.project ? `${m.project}: ` : ''}${m.title} · ${m.done ? 'Achieved' : 'Not yet achieved'}`;

	/** Accessible name: project, title and state, e.g. "PolkaJAM: GP 0.8.1 released, done". */
	const nameOf = (m) => `${m.project ? `${m.project}: ` : ''}${m.title}${m.done ? ', done' : ''}`;

	/** Centres a tooltip over its icon unless that would push it past an edge of the chart. */
	const align = (m) => {
		const centre = m.x + ICON / 2;
		const half = (m.title.length * TOOLTIP_CHAR + 16) / 2;
		if (centre - half < 0) return 'start';
		if (centre + half > width) return 'end';
		return 'centre';
	};

	/** An edge's line, stopping where its arrowhead starts, and the arrowhead at its end. */
	const arrow = (points) => {
		const [tx, ty] = points.at(-1);
		const [px, py] = points.at(-2);
		const length = Math.hypot(tx - px, ty - py) || 1;
		const [dx, dy] = [(tx - px) / length, (ty - py) / length];
		const [bx, by] = [tx - dx * ARROW, ty - dy * ARROW];
		return {
			line: [...points.slice(0, -1), [bx, by]]
				.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`)
				.join(' '),
			head: `M${tx} ${ty}L${bx - dy * ARROW_HALF} ${by + dx * ARROW_HALF}L${bx + dy * ARROW_HALF} ${by - dx * ARROW_HALF}Z`
		};
	};
</script>

<svelte:window onkeydown={clearOnEscape} />

{#snippet inline(nodes)}
	{#each nodes as node, i (i)}{#if 'text' in node}{node.text}{:else if node.tag === 'a'}<a
				href={node.href}
				rel="external">{@render inline(node.children)}</a
			>{:else}<svelte:element this={node.tag}>{@render inline(node.children)}</svelte:element
			>{/if}{/each}
{/snippet}

<figure
	bind:this={figure}
	class="milestones"
	aria-label={label}
	style:--icon={rem(ICON)}
	style:--mark={rem(MARK)}
	style:--label-gap={rem(LABEL_GAP)}
	style:--label-line={rem(LABEL_LINE)}
	style:--label-font={rem(LABEL_FONT)}
	style:--label-tracking="{LABEL_TRACKING}em"
	style:--legend-font={rem(LEGEND_FONT)}
	style:--legend-tracking="{LEGEND_TRACKING}em"
	style:--legend-padding={rem(LEGEND_PADDING)}
>
	<div class="milestones__scroll">
		<div class="milestones__plot" style:width={rem(width)} style:height={rem(height)}>
			<svg class="milestones__edges" viewBox="0 0 {width} {height}" aria-hidden="true">
				{#each edges as edge (`${edge.from}->${edge.to}`)}
					{@const path = arrow(edge.points)}
					<path class="milestones__edge" d={path.line} />
					<path class="milestones__arrow" d={path.head} />
				{/each}
			</svg>

			{#each boxes as box (box.id)}
				<div
					class="milestones__box"
					style:left={rem(box.x)}
					style:top={rem(box.y)}
					style:width={rem(box.width)}
					style:height={rem(box.height)}
				>
					{#if box.slug}
						<a
							class="milestones__legend"
							style:left={rem(box.legendX)}
							href={resolve('/project/[project]', { project: box.slug })}>{box.name}</a
						>
					{:else}
						<span class="milestones__legend" style:left={rem(box.legendX)}>{box.name}</span>
					{/if}
				</div>
			{/each}

			<ol class="milestones__list">
				{#each milestones as m (m.id)}
					{@const name = nameOf(m)}
					<li class="milestones__milestone" style:left={rem(m.x)} style:top={rem(m.y)}>
						<button
							type="button"
							class="milestones__mark"
							aria-label={name}
							aria-pressed={selected === m.id}
							onclick={() => toggle(m.id)}
							><span class="milestones__icon">
								<MilestoneIcon kind={m.kind} done={m.done} />
							</span>
							<span class="milestones__tooltip milestones__tooltip--{align(m)}" aria-hidden="true"
								>{m.title}</span
							></button
						>
						{#if m.lines.length}
							<span class="milestones__label" aria-hidden="true">
								{#each m.lines as line, i (i)}
									<span>{line}</span>
								{/each}
							</span>
						{/if}
					</li>
				{/each}
			</ol>
		</div>
	</div>

	<div class="milestones__panel" aria-live="polite" bind:this={panel}>
		<p class="milestones__hint" hidden={selected !== undefined}>Click on an icon to learn more.</p>
		{#each milestones as m (m.id)}
			<div class="milestones__detail" hidden={selected !== m.id}>
				<p class="milestones__heading">{headingOf(m)}</p>
				{#if m.item || m.target || m.href}
					<p>
						{#if m.item}{@render inline(m.item)}{/if}
						{#if m.target}
							<a
								href={resolve(`/project/[project]#${m.target.anchor}`, { project: m.target.slug })}
								data-sveltekit-reload>More on the {m.project} page</a
							>
						{:else if m.href}
							<a href={m.href} rel="external">More details</a>
						{/if}
					</p>
				{/if}
			</div>
		{/each}
	</div>
</figure>

<style>
	.milestones {
		margin: 0;
		text-align: left;
	}

	.milestones__scroll {
		overflow-x: auto;
		/*
		 * Room above the top row for its tooltips, which would otherwise be clipped here; the
		 * negative margin keeps that room from pushing the chart away from its heading.
		 */
		padding: 1.5rem 0.25rem 0.25rem;
		margin-top: -0.75rem;
	}

	/* Readers on a wide screen should see the whole chart without scrolling it. */
	@media (min-width: 48rem) {
		.milestones__scroll {
			width: max-content;
			min-width: 100%;
			max-width: calc(100vw - 2rem);
			margin-left: 50%;
			translate: -50%;
		}
	}

	.milestones__plot {
		position: relative;
		max-width: none;
		margin: 0 auto;
		isolation: isolate;
	}

	.milestones__edges {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.milestones__edge {
		fill: none;
		stroke: var(--accent-dim);
		stroke-width: 1.5;
		stroke-linejoin: round;
	}

	.milestones__arrow {
		fill: var(--accent-dim);
	}

	.milestones__box {
		position: absolute;
		border: 1px solid var(--rule);
		border-radius: 4px;
	}

	.milestones__legend {
		position: absolute;
		top: 0;
		padding: 0 var(--legend-padding);
		max-width: none;
		transform: translateY(-50%);
		background: var(--paper);
		font-family: var(--displayFont);
		font-size: var(--legend-font);
		font-weight: 500;
		line-height: 1;
		letter-spacing: var(--legend-tracking);
		text-transform: uppercase;
		white-space: nowrap;
		color: var(--ink-faint);
		text-decoration: none;
	}

	a.milestones__legend:hover {
		color: var(--accent);
	}

	.milestones__list {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.milestones__milestone {
		position: absolute;
		width: var(--icon);
		height: var(--icon);
		margin: 0;
	}

	.milestones__mark {
		position: absolute;
		top: calc((var(--icon) - var(--mark)) / 2);
		left: calc((var(--icon) - var(--mark)) / 2);
		width: var(--mark);
		max-width: none;
		height: var(--mark);
		display: grid;
		place-items: center;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: 4px;
		background: none;
		color: var(--accent);
		font: inherit;
		letter-spacing: normal;
		text-decoration: none;
		cursor: pointer;
	}

	/* Inside the mark, so the ring stays clear of the border of a box around it. */
	.milestones__mark:focus {
		outline-offset: -2px;
	}

	/*
	 * Raised while its tooltip shows: the tooltip lives inside the mark, so the mark itself has
	 * to rise above the icons and labels drawn after it.
	 */
	.milestones__mark:focus-visible {
		z-index: 1;
	}

	/* Touch browsers keep :hover after a tap, which would leave the tooltip stuck open. */
	@media (hover: hover) {
		.milestones__mark:hover {
			z-index: 1;
			color: var(--ink-strong);
		}

		.milestones__mark:hover .milestones__tooltip {
			display: block;
		}
	}

	.milestones__mark[aria-pressed='true'] {
		background: color-mix(in srgb, var(--accent) 18%, transparent);
		box-shadow: inset 0 0 0 1.5px var(--accent);
	}

	.milestones__icon {
		display: block;
		width: var(--icon);
		height: var(--icon);
	}

	.milestones__tooltip {
		display: none;
		position: absolute;
		bottom: calc(100% + 0.125rem);
		width: max-content;
		max-width: none;
		padding: 0.2rem 0.5rem;
		border: 1px solid var(--rule);
		border-radius: 3px;
		background: var(--paper-raised);
		color: var(--ink-strong);
		font-family: var(--primaryFont);
		font-size: 0.8125rem;
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
	}

	.milestones__mark:focus-visible .milestones__tooltip {
		display: block;
	}

	.milestones__tooltip--start {
		left: 0;
	}

	.milestones__tooltip--centre {
		left: 50%;
		transform: translateX(-50%);
	}

	.milestones__tooltip--end {
		right: 0;
	}

	.milestones__label {
		position: absolute;
		top: 50%;
		left: calc(var(--icon) + var(--label-gap));
		max-width: none;
		transform: translateY(-50%);
		font-family: var(--displayFont);
		font-size: var(--label-font);
		font-weight: 500;
		line-height: var(--label-line);
		letter-spacing: var(--label-tracking);
		text-transform: uppercase;
		color: var(--ink-strong);
		white-space: nowrap;
	}

	.milestones__label > span {
		display: block;
	}

	.milestones__panel {
		min-height: 7rem;
		margin: 1.25rem 0 0;
		padding: 1rem 0 0;
		border-top: 1px solid var(--rule);
		color: var(--ink);
	}

	.milestones__panel p {
		margin: 0 0 0.5rem;
	}

	.milestones__hint {
		color: var(--ink-faint);
	}

	.milestones__heading {
		color: var(--ink-strong);
		font-weight: bold;
	}
</style>
