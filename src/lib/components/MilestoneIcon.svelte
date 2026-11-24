<!--
	A milestone icon, picked by kind, drawn in `currentColor` on a 24×24 grid.

	Each icon is a `shape` plus optional `inner` and `outer` details. Open, everything is
	stroked. Done, the shape is filled and its inner details are stroked in the paper colour so
	they stay visible on the fill; outer details are drawn the same either way.
-->
<script module>
	/**
	 * @typedef {Object} Kind
	 * @property {string} name Legend name.
	 * @property {string[]} shape Closed outline(s), filled when done.
	 * @property {string[]} [inner] Details drawn inside the shape.
	 * @property {string[]} [outer] Details drawn outside the shape.
	 */

	/** @type {Record<string, Kind>} In legend order. */
	export const kinds = {
		spec: {
			name: 'Spec release',
			shape: ['M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z'],
			inner: ['M14 3.9V8h4.1', 'M8.5 12.5h7', 'M8.5 16h7']
		},
		poc: {
			name: 'Proof of concept',
			shape: [
				'M9 16c0-1.6-.7-2.5-1.6-3.6A6 6 0 1 1 18 8.6a6 6 0 0 1-1.4 3.8c-.9 1.1-1.6 2-1.6 3.6z',
				'M9 18.5h6v1a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z'
			],
			inner: ['M10.5 11l1.5 1.5 1.5-1.5', 'M12 12.5V16']
		},
		demo: {
			name: 'Demo',
			shape: ['M3 5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z'],
			inner: ['M10.5 7.5v5l4-2.5z'],
			outer: ['M12 16v4', 'M8 20.5h8']
		},
		performance: {
			name: 'Performance',
			shape: ['M13.5 2.5 5 13.5h6.5l-1 8 8.5-11h-6.5z']
		},
		perftest: {
			name: 'Performance test',
			shape: ['M12 6a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15z'],
			inner: ['M12 13.5V10', 'M12 13.5l2.5 1.5'],
			outer: ['M9.5 2.5h5', 'M12 2.5V6', 'M18.5 6.5l1.5 1.5']
		},
		reliability: {
			name: 'Reliability',
			shape: [
				'M12 20.5C8 18 3 14.6 3 9.2A4.7 4.7 0 0 1 7.7 4.5c1.8 0 3.3.9 4.3 2.4 1-1.5 2.5-2.4 4.3-2.4A4.7 4.7 0 0 1 21 9.2c0 5.4-5 8.8-9 11.3z'
			],
			inner: ['M6.5 11.5h2.5l1.5-2.5 2 5 1.5-2.5h3.5']
		},
		weights: {
			name: 'Final gas weights',
			shape: ['M7 10h10l3 10.5H4z'],
			inner: ['M9 15.5h6'],
			outer: ['M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z']
		},
		conformance: {
			name: 'Conformance test',
			shape: [
				'M9 4.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-3',
				'M9 3h6v3H9z'
			],
			inner: ['M9 13.5l2 2 4-4']
		},
		audited: {
			name: 'Audited',
			shape: ['M12 2.5 4.5 5.5v6c0 4.6 3.2 8.4 7.5 9.9 4.3-1.5 7.5-5.3 7.5-9.9v-6z'],
			inner: ['M9 12l2 2 4-4']
		},
		sdk: {
			name: 'SDK release',
			shape: ['M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5z'],
			inner: ['M4.8 8 12 12l7.2-4', 'M12 12v8']
		},
		migration: {
			name: 'Migration',
			shape: ['M3 9h9.5V4.5L21 12l-8.5 7.5V15H3z']
		},
		launch: {
			name: 'Launch',
			shape: [
				'M12 2.5c2.8 2 4.5 5.4 4.5 9.5v5.5h-9V12c0-4.1 1.7-7.5 4.5-9.5z',
				'M7.5 12.5 4.5 16v3.5l3-2z',
				'M16.5 12.5l3 3.5v3.5l-3-2z'
			],
			inner: ['M12 8a1.75 1.75 0 1 1 0 3.5A1.75 1.75 0 0 1 12 8z'],
			outer: ['M10.5 20v1.5', 'M13.5 20v1.5']
		}
	};

	/** @type {Kind} */
	const circle = { name: '', shape: ['M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z'] };
</script>

<script>
	/**
	 * @typedef {Object} Props
	 * @property {string} [kind] A key of `kinds`; anything else is a plain circle.
	 * @property {boolean} [done]
	 */

	/** @type {Props} */
	let { kind, done = false } = $props();

	const icon = $derived(kind && Object.hasOwn(kinds, kind) ? kinds[kind] : circle);
</script>

<svg class="icon" class:icon--done={done} viewBox="0 0 24 24" aria-hidden="true">
	{#each icon.shape as d (d)}
		<path class="icon__shape" {d} />
	{/each}
	{#each icon.inner ?? [] as d (d)}
		<path class="icon__inner" {d} />
	{/each}
	{#each icon.outer ?? [] as d (d)}
		<path {d} />
	{/each}
</svg>

<style>
	.icon {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.icon:not(.icon--done) {
		color: color-mix(in srgb, currentColor 50%, var(--paper));
	}

	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.75;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.icon--done .icon__shape {
		fill: currentColor;
	}

	.icon--done .icon__inner {
		stroke: var(--paper);
	}
</style>
