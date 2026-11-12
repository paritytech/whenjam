/**
 * The home page roadmap, as props for <GanttChart>. Dates are the planned spans; progress
 * comes from each project's milestone count where there is a project page for it.
 */
export const roadmap = (projects = []) => {
	const percent = (slug) => projects.find((p) => p.slug === slug)?.progress?.percent ?? 0;
	// Only link to projects that have a page.
	const slug = (s) => (projects.some((p) => p.slug === s) ? s : undefined);

	return {
		label: 'JAM roadmap',
		start: '2026-07-01',
		end: '2027-09-30',
		endOfQ3_2026: true,
		rows: [
			{
				segments: [
					{
						id: 'polkajam',
						title: 'PolkaJAM',
						start: '2026-08-01',
						end: '2027-03-31',
						progress: percent('polkajam'),
						slug: slug('polkajam')
					}
				]
			},
			{
				segments: [
					{
						id: 'jam-testnet',
						dependsOn: [{ id: 'polkajam', type: 'FS' }],
						title: 'JAM testnet',
						start: '2027-04-01',
						end: '2027-06-30',
						progress: 0
					}
				]
			},
			{
				segments: [
					{
						id: 'parachain-service',
						// Can't finish until Minimal Relay has moved everything off the Relay Chain.
						dependsOn: [{ id: 'minimal-relay', type: 'FF' }],
						title: 'Parachain Service',
						start: '2026-07-01',
						end: '2027-06-30',
						progress: percent('parachain-service'),
						slug: slug('parachain-service')
					}
				]
			},
			{
				segments: [
					{
						id: 'minimal-relay',
						title: 'Minimal Relay',
						start: '2026-10-01',
						end: '2027-03-31',
						progress: percent('minimal-relay'),
						slug: slug('minimal-relay')
					}
				]
			}
		],
		milestones: [
			{ title: 'Launch JAM', date: '2027-07-15', joins: ['jam-testnet', 'parachain-service'] }
		]
	};
};
