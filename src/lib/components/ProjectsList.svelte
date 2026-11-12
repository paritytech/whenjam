<script>
	import { resolve } from '$app/paths';
	import { formatDate } from '#lib/assets/js/formatDate.js';
	import { showProgress } from '#lib/config.js';

	let { projects = [] } = $props();
</script>

<ul class="posts-list">
	{#each projects as project (project.slug)}
		<li>
			<article>
				<div class="post-body">
					<h2>
						<a href={resolve('/project/[project]', { project: project.slug })}>{project.title}</a>
					</h2>
					{#if project.updated}
					    <p style="font-size: 0.75rem;">Last updated: {formatDate(project.updated)}</p>
					{/if}
					{#if project.excerpt}
						<p>{project.excerpt}</p>
					{/if}
					{#if showProgress}
						<div class="progress">
							<div
								class="progress__bar"
								role="progressbar"
								aria-label="{project.title} progress"
								aria-valuemin="0"
								aria-valuemax="100"
								aria-valuenow={project.progress.percent}
							>
								<div class="progress__fill" style="width: {project.progress.percent}%"></div>
							</div>
							<p class="progress__label">{project.progress.percent}% complete</p>
						</div>
					{/if}
				</div>
			</article>
		</li>
	{/each}
</ul>
