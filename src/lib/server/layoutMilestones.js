import {
	ICON,
	LABEL_GAP,
	LABEL_LINE,
	LABEL_FONT,
	LABEL_TRACKING,
	LEGEND_FONT,
	LEGEND_TRACKING,
	LEGEND_PADDING
} from '../assets/js/milestoneGeometry.js';
import { textWidth } from './textWidth.js';

/** Labels are wrapped to about this many characters a line, at most three lines, to keep the chart narrow. */
const LABEL_WRAP = 10;
const LABEL_LINES = 3;

/** Box padding, in px, left of the first column and right of the last milestone. */
const PAD_LEFT = 8;
const PAD_RIGHT = 6;
/** A legend straddles its box's top border: how far it reaches either side, and where it starts. */
const LEGEND_HALF = 6;
const LEGEND_LEFT = 8;
/** Room below a box's top border, keeping rows and tracks clear of the legend. */
const LEGEND_ROOM = 12;
const PAD_BOTTOM = 6;
/** Between boxes; the next legend reaches up into it. */
const BAND_GAP = 14;
/**
 * In a channel: from a milestone to the first track, and from the last track to the next column,
 * which holds the arrowhead. LEAD exceeds PAD_RIGHT by BORDER_CLEAR, so no track runs along the
 * right border of a box that ends at that column.
 */
const LEAD = 10;
const TAIL = 12;
/** Between parallel tracks. */
const TRACK = 6;
/** Minimum space between rows, and above the first and below the last. */
const ROW_GAP = 12;
const EDGE_ROOM = 4;
/** Minimum distance between a legend or a loose milestone and anything it must not touch. */
const CLEAR = 4;
/** Minimum distance between a box's border and an edge running alongside it. */
const BORDER_CLEAR = 4;

const longest = (lines) => Math.max(...lines.map((line) => line.length));
const average = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
const range = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => from + k);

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

/** A milestone's footprint: its icon, plus its label when it shows one. */
const footprint = (m) => {
	const lines = m.labelled ? wrap(m.title) : [];
	return {
		lines,
		width: lines.length
			? ICON + LABEL_GAP + Math.max(...lines.map((l) => textWidth(l, LABEL_FONT, LABEL_TRACKING)))
			: ICON,
		height: Math.max(ICON, lines.length * LABEL_LINE)
	};
};

const legendWidth = (name) => textWidth(name, LEGEND_FONT, LEGEND_TRACKING) + 2 * LEGEND_PADDING;

/** Lowest free track for an interval, after `from`, given the intervals already on each track. */
const freeTrack = (tracks, interval, from = 0) => {
	let t = from;
	while (tracks[t]?.some((other) => other[0] <= interval[1] && interval[0] <= other[1])) t++;
	(tracks[t] ??= []).push(interval);
	return t;
};

/** Every pair of edges, sharing neither end, that run along the same stretch. */
const tangles = (paths) => {
	const segments = paths.flatMap((p, k) =>
		p.points.slice(1).map((b, s) => ({ k, a: p.points[s], b, flat: p.points[s][1] === b[1] }))
	);
	const along = (s, t, axis) => {
		const lo = Math.max(Math.min(s.a[axis], s.b[axis]), Math.min(t.a[axis], t.b[axis]));
		const hi = Math.min(Math.max(s.a[axis], s.b[axis]), Math.max(t.a[axis], t.b[axis]));
		return hi - lo > 0.01;
	};
	const pairs = [];
	for (const s of segments) {
		for (const t of segments) {
			const [p, q] = [paths[s.k], paths[t.k]];
			if (s.k >= t.k || p.from === q.from || p.to === q.to || s.flat !== t.flat) continue;
			const across = s.flat ? 1 : 0;
			if (s.a[across] === t.a[across] && along(s, t, 1 - across)) pairs.push([s.k, t.k]);
		}
	}
	return pairs;
};

/** Ordinal height of a row, for comparing vertical extents before any sizes are known. */
const rowOrd = (p) => p.band * 1000 + 2 * p.row + 1;

/** Each column's left edge, given the channel widths. */
const columnXs = (colW, chanW) => {
	const xs = [PAD_LEFT];
	for (let c = 1; c < colW.length; c++) xs[c] = xs[c - 1] + colW[c - 1] + chanW[c - 1];
	return xs;
};

/**
 * The graph, with each milestone's column: one past its furthest dependency, so every arrow
 * points right. A column is as wide as its widest milestone, in every band.
 */
const graphOf = (milestones, edges) => {
	const order = new Map(milestones.map((m, i) => [m.id, i]));
	const size = new Map(milestones.map((m) => [m.id, footprint(m)]));
	const preds = new Map(milestones.map((m) => [m.id, []]));
	const succs = new Map(milestones.map((m) => [m.id, []]));
	for (const e of edges) {
		preds.get(e.to).push(e.from);
		succs.get(e.from).push(e.to);
	}
	const column = new Map();
	const columnOf = (id) => {
		if (!column.has(id)) column.set(id, Math.max(-1, ...preds.get(id).map(columnOf)) + 1);
		return column.get(id);
	};
	milestones.forEach((m) => columnOf(m.id));
	const columns = Math.max(0, ...column.values()) + 1;
	const colW = range(0, columns - 1).map((c) =>
		Math.max(
			ICON,
			...milestones.filter((m) => column.get(m.id) === c).map((m) => size.get(m.id).width)
		)
	);
	return { milestones, edges, order, size, preds, succs, column, columns, colW };
};

/** Puts a milestone in a row of band `b` and marks its slot taken. */
const occupy = (g, grid, id, b, row) => {
	grid.place.set(id, { band: b, row });
	grid.slots.set(`${b}:${row}:${g.column.get(id)}`, id);
	grid.bands[b].rows = Math.max(grid.bands[b].rows, row + 1);
};

/** The first free row from `from` down, in band `b` and column `c`. */
const freeRow = (grid, b, c, from) => {
	let row = Math.max(0, from);
	while (grid.slots.has(`${b}:${row}:${c}`)) row++;
	return row;
};

/**
 * One band per project with milestones, in source order. Milestones in the same column stack
 * into rows, each as near as it can get to the average row of its dependencies in the band,
 * so chains stay straight.
 */
const placeProjects = (g, projects) => {
	const grid = {
		bands: projects
			.filter((p) => g.milestones.some((m) => m.project === p.slug))
			.map((p) => ({ slug: p.slug, name: p.name, rows: 0 })),
		place: new Map(),
		slots: new Map()
	};
	grid.bands.forEach((band, b) => {
		const members = g.milestones.filter((m) => m.project === band.slug);
		for (let c = 0; c < g.columns; c++) {
			const here = members
				.filter((m) => g.column.get(m.id) === c)
				.map((m) => {
					const rows = g.preds
						.get(m.id)
						.filter((p) => grid.place.get(p)?.band === b)
						.map((p) => grid.place.get(p).row);
					return { id: m.id, key: rows.length ? average(rows) : undefined };
				});
			here
				.filter((n) => n.key !== undefined)
				.sort((x, y) => x.key - y.key || g.order.get(x.id) - g.order.get(y.id))
				.forEach((n) => occupy(g, grid, n.id, b, freeRow(grid, b, c, Math.round(n.key))));
			here
				.filter((n) => n.key === undefined)
				.forEach((n) => occupy(g, grid, n.id, b, freeRow(grid, b, c, 0)));
		}
	});
	return grid;
};

/** Where band `b`'s box ends, given the columns' left edges: past its milestones and its legend. */
const boxEnd = (g, grid, b, xs) =>
	Math.max(
		LEGEND_LEFT * 2 + legendWidth(grid.bands[b].name),
		...g.milestones
			.filter((m) => grid.place.get(m.id)?.band === b && m.project !== undefined)
			.map((m) => xs[g.column.get(m.id)] + g.size.get(m.id).width + PAD_RIGHT)
	);

/**
 * Puts each milestone outside any project in the band nearest its neighbours whose box ends
 * before its column, or in an extra band at the bottom, then in the free row nearest its
 * neighbours there. Boxes are measured with the narrowest channels: channels only grow from
 * here, so a milestone placed clear of a box now stays clear of it.
 */
const placeLoose = (g, grid, banned) => {
	const narrowX = columnXs(g.colW, Array(g.columns).fill(LEAD + TAIL));
	let extra;
	for (const m of g.milestones.filter((m) => m.project === undefined)) {
		const c = g.column.get(m.id);
		const neighbours = [...g.preds.get(m.id), ...g.succs.get(m.id)].filter((n) =>
			grid.place.has(n)
		);
		const near = neighbours.length
			? average(neighbours.map((n) => grid.place.get(n).band))
			: undefined;
		const fits = grid.bands
			.map((_, b) => b)
			.filter((b) => !banned.get(m.id)?.has(b))
			.filter((b) => b === extra || narrowX[c] >= boxEnd(g, grid, b, narrowX) + CLEAR);
		let b = fits[0];
		if (b === undefined) {
			extra = grid.bands.push({ rows: 0 }) - 1;
			b = extra;
		} else if (near !== undefined) {
			for (const f of fits) if (Math.abs(f - near) < Math.abs(b - near)) b = f;
		}
		const rows = neighbours
			.filter((n) => grid.place.get(n).band === b)
			.map((n) => grid.place.get(n).row);
		occupy(g, grid, m.id, b, freeRow(grid, b, c, rows.length ? Math.round(average(rows)) : 0));
	}
};

/**
 * How each edge runs: straight along its row where every slot it crosses is free; with one
 * step through the channel between neighbouring columns; along the source's or the target's
 * row; or else through the horizontal channel beside the source's row. Runs along rows
 * reserve the slots and channels they cross, and shorter edges choose first. `forced` edges
 * always take a horizontal channel.
 */
const chooseRoutes = (g, grid, forced) => {
	const reserved = new Map();
	const shares = (e, f) => e.from === f.from || e.to === f.to;
	const runFree = (e, b, row, cols, spots) =>
		cols.every((c) => !grid.slots.has(`${b}:${row}:${c}`)) &&
		spots.every((s) => (reserved.get(`${b}:${row}:${s}`) ?? []).every((f) => shares(e, f)));
	const reserve = (e, b, row, spots) => {
		for (const s of spots) {
			const key = `${b}:${row}:${s}`;
			reserved.set(key, [...(reserved.get(key) ?? []), e]);
		}
	};

	return g.edges
		.map((e, index) => ({ ...e, index, i: g.column.get(e.from), j: g.column.get(e.to) }))
		.sort((x, y) => x.j - x.i - (y.j - y.i) || x.index - y.index)
		.map((e) => {
			const u = grid.place.get(e.from);
			const v = grid.place.get(e.to);
			const between = range(e.i + 1, e.j - 1);
			const spots = [...between.map((c) => `s${c}`), ...range(e.i, e.j - 1).map((c) => `c${c}`)];
			const route = { ...e, u, v };
			const gap = rowOrd(v) >= rowOrd(u) ? u.row + 1 : u.row;
			if (forced.has(e.index)) return { ...route, kind: 'channel', gap };
			if (u.band === v.band && u.row === v.row && runFree(e, u.band, u.row, between, spots)) {
				reserve(e, u.band, u.row, spots);
				return { ...route, kind: 'straight' };
			}
			if (e.j === e.i + 1) return { ...route, kind: 'step' };
			if (runFree(e, u.band, u.row, [...between, e.j], spots)) {
				reserve(e, u.band, u.row, spots);
				return { ...route, kind: 'alongSource' };
			}
			if (runFree(e, v.band, v.row, [e.i, ...between], spots)) {
				reserve(e, v.band, v.row, spots);
				return { ...route, kind: 'alongTarget' };
			}
			return { ...route, kind: 'channel', gap };
		})
		.sort((x, y) => x.index - y.index);
};

/**
 * Tracks in the horizontal channels: edges from one source share a track; overlapping spans
 * do not. Each channel route is tagged with its group's key.
 */
const horizontalTracks = (routes) => {
	const groups = new Map();
	for (const r of routes.filter((r) => r.kind === 'channel')) {
		const channel = `${r.u.band}:${r.gap}`;
		const key = `${channel}:${r.from}`;
		const group = groups.get(key) ?? { channel, from: r.i, to: r.j - 1 };
		group.to = Math.max(group.to, r.j - 1);
		groups.set(key, group);
		r.hKey = key;
	}
	const tracks = new Map();
	for (const group of [...groups.values()].sort((x, y) => x.from - y.from)) {
		if (!tracks.has(group.channel)) tracks.set(group.channel, []);
		group.track = freeTrack(tracks.get(group.channel), [group.from, group.to]);
	}
	return { groups, count: new Map([...tracks].map(([channel, t]) => [channel, t.length])) };
};

/** A channel route's horizontal track, as an ordinal height between the rows around it. */
const hOrd = (h, r) => {
	const { channel, track } = h.groups.get(r.hKey);
	return r.u.band * 1000 + 2 * r.gap - 0.5 + (track + 1) / (h.count.get(channel) + 1);
};

/**
 * Tracks in the vertical channels between columns. Segments are grouped by what they may
 * share: the arrival into a target, or the departure from a source. A group attaches on the
 * left where it leaves a source (or a run reaches it from the left) and on the right where it
 * heads into a target (or a run). Within a channel, a group leaving a row takes a track left
 * of any group entering a target on that row, or their stubs on that row would overlap.
 */
const verticalTracks = (routes, h, columns) => {
	const groups = new Map();
	const vertical = (channel, key, y1, y2, left, right) => {
		const id = `${channel}:${key}`;
		const group = groups.get(id) ?? {
			channel,
			lo: Infinity,
			hi: -Infinity,
			left: [],
			right: [],
			after: new Set()
		};
		group.lo = Math.min(group.lo, y1, y2);
		group.hi = Math.max(group.hi, y1, y2);
		if (left !== undefined) group.left.push(left);
		if (right !== undefined) group.right.push(right);
		groups.set(id, group);
		return id;
	};
	for (const r of routes) {
		const yu = rowOrd(r.u);
		const yv = rowOrd(r.v);
		if (r.kind === 'step') r.down = vertical(r.i, `to:${r.to}`, yu, yv, yu, yv);
		if (r.kind === 'alongSource') r.down = vertical(r.j - 1, `to:${r.to}`, yu, yv, yu, yv);
		if (r.kind === 'alongTarget') r.down = vertical(r.i, `from:${r.from}`, yu, yv, yu, yv);
		if (r.kind === 'channel') {
			const yh = hOrd(h, r);
			r.out = vertical(r.i, `from:${r.from}`, yu, yh, yu, undefined);
			r.down = vertical(r.j - 1, `to:${r.to}`, yh, yv, undefined, yv);
			// A forced edge between neighbouring columns jogs within one channel: its horizontal
			// stretch runs right, so its departure track must lie left of its arrival track.
			if (r.i === r.j - 1) groups.get(r.down).after.add(groups.get(r.out));
		}
	}

	const count = Array(Math.max(0, columns - 1)).fill(0);
	for (let c = 0; c < columns - 1; c++) {
		const inChannel = [...groups.values()].filter((g) => g.channel === c);
		const before = new Map(inChannel.map((g) => [g, new Set(g.after)]));
		for (const g of inChannel) {
			for (const k of inChannel) {
				if (g !== k && g.left.some((y) => k.right.includes(y))) before.get(k).add(g);
			}
		}
		const tracks = [];
		const pending = [...inChannel].sort((x, y) => x.lo - y.lo || x.hi - y.hi);
		while (pending.length) {
			const ready = pending.find((g) => [...before.get(g)].every((p) => p.track !== undefined));
			/**
			 * Crossing edges can make the order circular; the overlap that leaves is untangled by
			 * forcing one of them through a horizontal channel.
			 */
			const g = ready ?? pending[0];
			const from = Math.max(
				0,
				...[...before.get(g)].filter((p) => p.track !== undefined).map((p) => p.track + 1)
			);
			g.track = freeTrack(tracks, [g.lo, g.hi], from);
			pending.splice(pending.indexOf(g), 1);
		}
		count[c] = tracks.length;
	}
	return { groups, count };
};

/**
 * Positions, once every channel's track count is known: column and track x, and from the top
 * down, each band's rows and horizontal channels. Sets each band's `top` and `bottom`.
 */
const measure = (g, grid, h, v) => {
	const colX = columnXs(
		g.colW,
		v.count.map((n) => LEAD + Math.max(0, n - 1) * TRACK + TAIL)
	);
	const rowY = new Map();
	const rowBox = new Map();
	const channelY = new Map();
	let y = LEGEND_HALF;
	grid.bands.forEach((band, b) => {
		const boxed = band.slug !== undefined;
		band.top = y;
		y += boxed ? LEGEND_ROOM : 0;
		for (let gap = 0; gap <= band.rows; gap++) {
			const tracks = h.count.get(`${b}:${gap}`) ?? 0;
			const min = gap === 0 || gap === band.rows ? EDGE_ROOM : ROW_GAP;
			const height = Math.max(min, tracks ? (tracks + 1) * TRACK : 0);
			channelY.set(`${b}:${gap}`, { top: y, height, tracks });
			y += height;
			if (gap < band.rows) {
				const height = Math.max(
					ICON,
					...g.milestones
						.filter((m) => grid.place.get(m.id).band === b && grid.place.get(m.id).row === gap)
						.map((m) => g.size.get(m.id).height)
				);
				rowBox.set(`${b}:${gap}`, { top: y, height });
				rowY.set(`${b}:${gap}`, y + height / 2);
				y += height;
			}
		}
		y += boxed ? PAD_BOTTOM : 0;
		band.bottom = y;
		y += BAND_GAP;
	});
	return {
		colX,
		rowY,
		rowBox,
		channelY,
		trackX: (c, t) => colX[c] + g.colW[c] + LEAD + t * TRACK,
		east: (id) => colX[g.column.get(id)] + g.size.get(id).width,
		west: (id) => colX[g.column.get(id)]
	};
};

/** Drops repeated points, and points in the middle of a straight stretch. */
const tidy = (points) =>
	points.filter((p, k) => {
		const prev = points[k - 1];
		const next = points[k + 1];
		if (prev && prev[0] === p[0] && prev[1] === p[1]) return false;
		return !(
			prev &&
			next &&
			((prev[0] === p[0] && p[0] === next[0]) || (prev[1] === p[1] && p[1] === next[1]))
		);
	});

/** Each edge's polyline, from its source's east edge to its target's west edge. */
const drawPaths = (routes, h, v, at) => {
	const portY = (p) => at.rowY.get(`${p.band}:${p.row}`);
	const hTrackY = (r) => {
		const { channel, track } = h.groups.get(r.hKey);
		const { top, height, tracks } = at.channelY.get(channel);
		return top + ((track + 1) * height) / (tracks + 1);
	};
	const vTrackX = (id) => at.trackX(v.groups.get(id).channel, v.groups.get(id).track);
	return routes.map((r) => {
		const start = [at.east(r.from), portY(r.u)];
		const end = [at.west(r.to), portY(r.v)];
		let points = [start, end];
		if (r.kind === 'step' || r.kind === 'alongSource' || r.kind === 'alongTarget') {
			const x = vTrackX(r.down);
			points = [start, [x, start[1]], [x, end[1]], end];
		}
		if (r.kind === 'channel') {
			const x1 = vTrackX(r.out);
			const x2 = vTrackX(r.down);
			const yh = hTrackY(r);
			points = [start, [x1, start[1]], [x1, yh], [x2, yh], [x2, end[1]], end];
		}
		return { from: r.from, to: r.to, points: tidy(points) };
	});
};

/** The vertical stretches of all paths. */
const verticalsOf = (paths) =>
	paths.flatMap((p) =>
		p.points.slice(1).flatMap((q, k) => {
			const prev = p.points[k];
			return prev[0] === q[0]
				? [{ x: q[0], lo: Math.min(prev[1], q[1]), hi: Math.max(prev[1], q[1]) }]
				: [];
		})
	);

/**
 * A box runs from the left edge to just past its last milestone, and is wide enough for its
 * legend. The legend moves right, past any edge crossing the top border where it would sit.
 * The right border moves right, past any edge that would run alongside it. A band whose loose
 * milestones leave its legend no clear spot is reported as crowded.
 */
const placeBoxes = (g, grid, at, paths) => {
	const verticals = verticalsOf(paths);
	const crowded = [];
	const boxes = grid.bands
		.map((band, b) => ({ band, b }))
		.filter(({ band }) => band.slug !== undefined)
		.map(({ band, b }) => {
			const width = legendWidth(band.name);
			const crossings = verticals
				.filter((s) => s.lo < band.top + LEGEND_HALF && s.hi > band.top - LEGEND_HALF)
				.map((s) => s.x);
			const loose = g.milestones.filter(
				(m) => m.project === undefined && grid.place.get(m.id).band === b
			);
			const limit = Math.min(Infinity, ...loose.map((m) => at.west(m.id) - CLEAR));
			const clear = (s) => crossings.every((x) => x < s - CLEAR || x > s + width + CLEAR);
			let legendX = [LEGEND_LEFT, ...crossings.map((x) => x + CLEAR + 1)]
				.sort((s, t) => s - t)
				.find((s) => clear(s) && s + width + LEGEND_LEFT <= limit);
			if (legendX === undefined) {
				crowded.push({ band: b, ids: loose.map((m) => m.id) });
				legendX = LEGEND_LEFT;
			}
			const alongside = verticals.filter((s) => s.hi > band.top && s.lo < band.bottom);
			const near = (x) => alongside.find((s) => Math.abs(s.x - x) < BORDER_CLEAR);
			let right = Math.max(boxEnd(g, grid, b, at.colX), legendX + width + LEGEND_LEFT);
			for (let s = near(right); s; s = near(right)) right = s.x + BORDER_CLEAR;
			return {
				slug: band.slug,
				x: 0,
				y: band.top,
				width: right,
				height: band.bottom - band.top,
				legendX
			};
		});
	return { boxes, crowded };
};

/**
 * One layout pass. `banned` keeps loose milestones out of bands where they crowded a legend;
 * `forced` sends edges through a horizontal channel, to untangle two edges that would otherwise
 * share a stretch.
 */
const attempt = (milestones, projects, edges, banned, forced) => {
	const g = graphOf(milestones, edges);
	const grid = placeProjects(g, projects);
	placeLoose(g, grid, banned);
	const routes = chooseRoutes(g, grid, forced);
	const h = horizontalTracks(routes);
	const v = verticalTracks(routes, h, g.columns);
	const at = measure(g, grid, h, v);
	const paths = drawPaths(routes, h, v, at);
	const { boxes, crowded } = placeBoxes(g, grid, at, paths);
	const nodes = new Map(
		milestones.map((m) => {
			const { band, row } = grid.place.get(m.id);
			const box = at.rowBox.get(`${band}:${row}`);
			return [
				m.id,
				{ x: at.west(m.id), y: box.top + (box.height - ICON) / 2, lines: g.size.get(m.id).lines }
			];
		})
	);
	const layout = {
		width: Math.ceil(
			Math.max(
				...boxes.map((b) => b.width),
				...milestones.map((m) => at.east(m.id)),
				...paths.flatMap((p) => p.points.map((q) => q[0]))
			) + 2
		),
		height: Math.ceil(grid.bands.at(-1).bottom + 2),
		boxes,
		nodes,
		edges: paths
	};
	return { layout, crowded, tangled: tangles(paths), routes };
};

/**
 * Lays out the milestone graph on a grid of shared columns, one band per project.
 *
 * - Columns: a milestone sits one column past its furthest dependency, so every arrow points
 *   right. A column is as wide as its widest milestone, in every band.
 * - Bands: each project is a box from the left edge, stacked in source order. Inside it,
 *   milestones in the same column stack into rows, ordered by the rows of their dependencies
 *   so chains stay straight. A milestone outside any project sits in the band nearest its
 *   neighbours whose box ends before its column, or in an extra band at the bottom.
 * - Routing: edges run orthogonally through channels: vertical ones between columns and
 *   horizontal ones between rows. An edge leaves its source to the right and enters its
 *   target from the left, running straight along a row where every slot it crosses is free,
 *   and along a horizontal channel otherwise. Edges get separate tracks wherever they would
 *   overlap, except edges into the same target (sharing the last stretch and arrowhead) and
 *   out of the same source (sharing the first stretch).
 *
 * Coordinates are in px from the chart's top left corner; a milestone's is that of its icon,
 * with its label's `lines` (none unless it is labelled) to the right.
 *
 * @param {{ id: string, title: string, labelled: boolean, project?: string }[]} milestones
 * @param {{ slug: string, name: string }[]} projects
 * @param {{ from: string, to: string }[]} edges
 */
export const layoutMilestones = (milestones, projects, edges) => {
	if (!milestones.length) return { width: 0, height: 0, boxes: [], nodes: new Map(), edges: [] };
	/** Loose milestones moved out of a band because they left its legend no clear spot. */
	const banned = new Map();
	/** Edges sent through a horizontal channel to untangle them. */
	const forced = new Set();
	for (;;) {
		const { layout, crowded, tangled, routes } = attempt(
			milestones,
			projects,
			edges,
			banned,
			forced
		);
		for (const { band, ids } of crowded) {
			for (const id of ids) banned.set(id, new Set([...(banned.get(id) ?? []), band]));
		}
		const movable = (r) => !forced.has(r.index) && r.kind !== 'straight' && r.kind !== 'channel';
		const pair = tangled.map((p) => p.map((k) => routes[k])).find((p) => p.some(movable));
		const move = pair
			?.filter(movable)
			.sort((x, y) => Number(y.kind === 'step') - Number(x.kind === 'step'))[0];
		if (move) forced.add(move.index);
		if (!crowded.length && !move) return layout;
	}
};
