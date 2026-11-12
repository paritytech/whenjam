<!--
	A horizontal timeline (Gantt) chart.

	Each row holds one or more segments laid end to end. A segment's span is its planned
	time; the deeper-coloured part from its start is how far through it the work is
	(`progress`, 0–100). A segment with a `slug` links to that project page. Milestones are
	diamonds; any segment ids listed in `joins` are drawn flowing into it.

	A segment's `dependsOn` lists the segments it depends on, each with a type:
	- `FS` (finish-to-start): it can't start until that one finishes. Drawn dropping from just
	  inside the other's end and turning into this one's start.
	- `FF` (finish-to-finish): it can't finish until that one finishes. Drawn from the other's
	  end across to just inside this one's end, arriving at the bar's edge.

	With `endOfQ3_2026`, the chart starts at the end of Q3 2026 (anything earlier is not
	shown), with a dashed line on its left edge: bars that start earlier are cut off at the
	line, and bars that end before it are hidden.

	Dates are ISO strings ('2026-09-30').
-->
<script>
	import { resolve } from '$app/paths';
	import { formatDate } from '#lib/assets/js/formatDate.js';

	/**
	 * @typedef {{ id: string, title: string, start: string, end: string, progress?: number, slug?: string, dependsOn?: Dependency[] }} Segment
	 * @typedef {{ id: string, type: 'FS' | 'FF' }} Dependency
	 * @typedef {{ segments: Segment[] }} Row
	 * @typedef {{ title: string, date: string, joins?: string[] }} Milestone
	 * @typedef {Object} Props
	 * @property {string} start First day shown (moved to the end of Q3 2026 if `endOfQ3_2026` and earlier).
	 * @property {string} end Last day shown.
	 * @property {Row[]} rows Top to bottom.
	 * @property {Milestone[]} [milestones]
	 * @property {boolean} [endOfQ3_2026] Mark the end of Q3 2026 and cut bars off at it.
	 * @property {string} [label] Accessible name for the chart.
	 */

	/** @type {Props} */
	let { start, end, rows, milestones = [], endOfQ3_2026 = false, label = 'Timeline' } = $props();

	// Vertical geometry, in rem, shared by the HTML layout and the connector SVG.
	const ROW = 3.25;
	const BAR_TOP = 1.5;
	const BAR_HEIGHT = 1.125;
	// How far inside the predecessor's end a finish-to-start link drops down.
	const DEP_INSET = 0.6;
	const barCentre = (rowIndex) => rowIndex * ROW + BAR_TOP + BAR_HEIGHT / 2;

	const time = (date) => new Date(date).getTime();

	// The instant Q3 2026 ends.
	const END_Q3_2026 = '2026-10-01';
	const chartStart = $derived(
		endOfQ3_2026 && time(start) < time(END_Q3_2026) ? END_Q3_2026 : start
	);

	const t0 = $derived(time(chartStart));
	const span = $derived(time(end) - t0);
	/** Horizontal position of a date, as a percentage of the chart width (clamped to it). */
	const x = (date) => Math.min(100, Math.max(0, ((time(date) - t0) / span) * 100));

	const height = $derived(rows.length * ROW);

	/** Where a segment's bar starts: its own start, or the end of Q3 2026 when cut off there. */
	const barStart = (segment) =>
		endOfQ3_2026 && time(segment.start) < time(END_Q3_2026) ? END_Q3_2026 : segment.start;
	const visible = (segment) => !endOfQ3_2026 || time(segment.end) > time(END_Q3_2026);

	/** Quarter boundaries inside the range, each with the label of the quarter that follows. */
	const quarters = $derived.by(() => {
		const out = [];
		const first = new Date(chartStart);
		let year = first.getUTCFullYear();
		let q = Math.floor(first.getUTCMonth() / 3);
		while (true) {
			const from = Date.UTC(year, q * 3, 1);
			const to = Date.UTC(year, q * 3 + 3, 1);
			if (from >= time(end)) break;
			const left = Math.max(0, ((from - t0) / span) * 100);
			const right = Math.min(100, ((to - t0) / span) * 100);
			out.push({ left, width: right - left, label: `Q${q + 1} ${year}` });
			q = (q + 1) % 4;
			if (q === 0) year += 1;
		}
		return out;
	});

	/** Where each visible segment's bar starts and ends, for drawing connectors. */
	const placed = $derived(
		new Map(
			rows.flatMap((row, i) =>
				row.segments
					.filter(visible)
					.map((s) => [s.id, { x0: x(barStart(s)), x: x(s.end), y: barCentre(i) }])
			)
		)
	);

	/**
	 * Dependency links as line pieces and an arrowhead, positioned with CSS lengths so the
	 * inset stays a fixed size however wide the chart is.
	 */
	const dependencies = $derived(
		rows.flatMap((row) =>
			row.segments.flatMap((s) =>
				(s.dependsOn ?? [])
					.filter((d) => placed.has(s.id) && placed.has(d.id))
					.map((d) =>
						link(d.type, placed.get(d.id), placed.get(s.id), `${d.type}:${d.id}->${s.id}`)
					)
					.filter(Boolean)
			)
		)
	);

	const at = (pct, insetRem = 0) =>
		`calc(${pct}% ${insetRem < 0 ? '-' : '+'} ${Math.abs(insetRem)}rem)`;
	const vertical = (left, y1, y2) => ({
		kind: 'v',
		left,
		top: Math.min(y1, y2),
		size: `${Math.abs(y2 - y1)}rem`
	});
	const horizontal = (left, top, width) => ({ kind: 'h', left, top, size: width });
	/** The edge of a bar that faces a row at `y`. */
	const edgeFacing = (bar, y) => bar.y + (y > bar.y ? 1 : -1) * (BAR_HEIGHT / 2);

	const link = (type, from, to, id) => {
		if (type === 'FS') {
			const top = edgeFacing(from, to.y);
			return {
				id,
				pieces: [
					vertical(at(from.x, -DEP_INSET), top, to.y),
					horizontal(at(from.x, -DEP_INSET), to.y, at(to.x0 - from.x, DEP_INSET))
				],
				arrow: { left: `${to.x0}%`, top: to.y, dir: 'right' }
			};
		}
		if (type === 'FF') {
			const edge = edgeFacing(to, from.y);
			return {
				id,
				pieces: [
					horizontal(`${from.x}%`, from.y, at(to.x - from.x, -DEP_INSET)),
					vertical(at(to.x, -DEP_INSET), from.y, edge)
				],
				arrow: { left: at(to.x, -DEP_INSET), top: edge, dir: edge > from.y ? 'down' : 'up' }
			};
		}
		return undefined;
	};

	const placedMilestones = $derived(
		milestones.map((m) => {
			const sources = (m.joins ?? []).map((id) => placed.get(id)).filter(Boolean);
			const y = sources.length
				? sources.reduce((sum, s) => sum + s.y, 0) / sources.length
				: barCentre(0);
			const mx = x(m.date);
			return {
				...m,
				x: mx,
				y,
				paths: sources.map((s) => `M ${s.x} ${s.y} H ${mx} V ${y}`)
			};
		})
	);

	const clampProgress = (p) => Math.min(100, Math.max(0, p ?? 0));
</script>

<figure class="gantt" aria-label={label}>
	<div class="gantt__scroll">
		<div class="gantt__inner">
			<div class="gantt__axis" aria-hidden="true">
				{#each quarters as quarter (quarter.label)}
					<span style:left="{quarter.left}%" style:width="{quarter.width}%">{quarter.label}</span>
				{/each}
			</div>

			<div class="gantt__plot" style:height="{height}rem">
				{#each quarters as quarter (quarter.label)}
					<div class="gantt__grid" style:left="{quarter.left}%" aria-hidden="true"></div>
				{/each}

				<svg
					class="gantt__joins"
					viewBox="0 0 100 {height}"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					{#each placedMilestones as milestone (milestone.title)}
						{#each milestone.paths as d (d)}
							<path {d} vector-effect="non-scaling-stroke" />
						{/each}
					{/each}
				</svg>

				<ol class="gantt__rows">
					{#each rows as row, i (i)}
						<li class="gantt__row" style:top="{i * ROW}rem" style:height="{ROW}rem">
							{#each row.segments.filter(visible) as segment (segment.id)}
								{@const left = x(barStart(segment))}
								{@const width = x(segment.end) - left}
								{@const progress = clampProgress(segment.progress)}
								<div class="gantt__segment" style:left="{left}%" style:width="{width}%">
									<span class="gantt__title" style="margin-left: 0.5rem">
										{#if segment.slug}
											<a href={resolve('/project/[project]', { project: segment.slug })}
												>{segment.title}</a
											>
										{:else}
											{segment.title}
										{/if}
									</span>
									<div
										class="gantt__bar"
										style:top="{BAR_TOP}rem"
										style:height="{BAR_HEIGHT}rem"
										role="progressbar"
										aria-label="{segment.title}, {formatDate(segment.start)} to {formatDate(
											segment.end
										)}"
										aria-valuemin="0"
										aria-valuemax="100"
										aria-valuenow={progress}
										title="{segment.title}: {progress}% done ({formatDate(
											segment.start
										)} – {formatDate(segment.end)})"
									>
										<div class="gantt__fill" style:width="{progress}%"></div>
									</div>
								</div>
							{/each}
						</li>
					{/each}
				</ol>

				{#each dependencies as dep (dep.id)}
					<div class="gantt__dependency" aria-hidden="true">
						{#each dep.pieces as piece, i (i)}
							<span
								class="gantt__dependency-{piece.kind}"
								style:left={piece.left}
								style:top="{piece.top}rem"
								style:width={piece.kind === 'h' ? piece.size : null}
								style:height={piece.kind === 'v' ? piece.size : null}
							></span>
						{/each}
						<span
							class="gantt__dependency-arrow gantt__dependency-arrow--{dep.arrow.dir}"
							style:left={dep.arrow.left}
							style:top="{dep.arrow.top}rem"
						></span>
					</div>
				{/each}

				{#each placedMilestones as milestone (milestone.title)}
					<div
						class="gantt__milestone"
						style:left="{milestone.x}%"
						style:top="{milestone.y}rem"
						title="{milestone.title} ({formatDate(milestone.date)})"
					>
						<span class="gantt__diamond" aria-hidden="true"></span>
						<span class="gantt__milestone-label">{milestone.title}</span>
					</div>
				{/each}

				{#if endOfQ3_2026}
					<div class="gantt__marker" style:left="{x(END_Q3_2026)}%">
						<span class="gantt__marker-label">End Q3 2026</span>
					</div>
				{/if}
			</div>
		</div>
	</div>
</figure>

<style>
	.gantt {
		margin: 0;
		--gantt-track: color-mix(in srgb, var(--accent) 22%, transparent);
		--gantt-fill: var(--accent);
	}

	.gantt__scroll {
		overflow-x: auto;
	}

	.gantt__inner {
		min-width: 36rem;
		/* Room for the marker labels under the plot and the milestone label to the right. */
		padding: 0 6.5rem 2rem 0;
	}

	.gantt__axis {
		position: relative;
		height: 1.5rem;
		border-bottom: 1px solid var(--rule);
	}

	.gantt__axis span {
		position: absolute;
		top: 0;
		text-align: center;
		font-family: var(--displayFont);
		font-size: 0.625rem;
		letter-spacing: 0.08em;
		color: var(--ink-faint);
		white-space: nowrap;
	}

	.gantt__plot {
		position: relative;
	}

	.gantt__grid {
		position: absolute;
		top: 0;
		bottom: 0;
		border-left: 1px solid var(--rule-soft);
	}

	.gantt__joins {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.gantt__joins path {
		fill: none;
		stroke: var(--accent-dim);
		stroke-width: 1.5;
	}

	.gantt__rows {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.gantt__row {
		position: absolute;
		left: 0;
		right: 0;
		margin: 0;
	}

	.gantt__segment {
		position: absolute;
		top: 0;
		bottom: 0;
	}

	.gantt__title {
		position: absolute;
		top: 0.35rem;
		left: 0;
		font-size: 0.875rem;
		line-height: 1;
		color: var(--ink-strong);
		white-space: nowrap;
	}

	.gantt__bar {
		position: absolute;
		left: 0;
		right: 0;
		border-radius: 3px;
		background: var(--gantt-track);
		overflow: hidden;
	}

	.gantt__fill {
		height: 100%;
		background: var(--gantt-fill);
	}

	.gantt__dependency > span {
		position: absolute;
		background: var(--accent-dim);
	}

	.gantt__dependency-v {
		width: 1.5px;
		transform: translateX(-50%);
	}

	.gantt__dependency-h {
		height: 1.5px;
		transform: translateY(-50%);
	}

	.gantt__dependency .gantt__dependency-arrow {
		width: 0;
		height: 0;
		background: none;
		border: 0.3rem solid transparent;
	}

	/* Each arrowhead's tip sits on its (left, top) point. */
	.gantt__dependency .gantt__dependency-arrow--right {
		border-right: 0;
		border-left: 0.4rem solid var(--accent-dim);
		transform: translate(-100%, -50%);
	}

	.gantt__dependency .gantt__dependency-arrow--up {
		border-top: 0;
		border-bottom: 0.4rem solid var(--accent-dim);
		transform: translateX(-50%);
	}

	.gantt__dependency .gantt__dependency-arrow--down {
		border-bottom: 0;
		border-top: 0.4rem solid var(--accent-dim);
		transform: translate(-50%, -100%);
	}

	.gantt__milestone {
		position: absolute;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		transform: translate(-0.55rem, -50%);
	}

	.gantt__diamond {
		width: 1.1rem;
		height: 1.1rem;
		flex: none;
		transform: rotate(45deg) scale(0.8);
		background: var(--accent);
		box-shadow: 0 0 0 3px var(--paper);
	}

	.gantt__milestone-label {
		font-family: var(--displayFont);
		font-size: 0.6875rem;
		font-weight: 500;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-strong);
		white-space: nowrap;
	}

	.gantt__marker {
		position: absolute;
		top: -0.5rem;
		bottom: -0.5rem;
		border-left: 2px dashed var(--ink-muted);
	}

	.gantt__marker-label {
		position: absolute;
		top: 100%;
		left: -1px;
		padding-top: 0.25rem;
		font-size: 0.75rem;
		color: var(--ink-muted);
		white-space: nowrap;
	}
</style>
