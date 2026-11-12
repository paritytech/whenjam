import { fetchProjects } from '#lib/assets/js/fetchProjects.js';
import { milestoneChart } from '#lib/server/milestones.js';

export const load = async () => {
	const projects = fetchProjects();
	return { projects, milestones: await milestoneChart(projects) };
};
