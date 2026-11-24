import { fetchProjects } from '#lib/assets/js/fetchProjects.js';
import { milestoneChart } from '#lib/server/milestones.js';

export const load = () => {
	const projects = fetchProjects();
	return { projects, milestones: milestoneChart(projects) };
};
