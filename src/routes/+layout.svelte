<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import { buildLabel } from '#lib/build.ts';
	import { followLive, live } from '#lib/live.svelte.ts';
	import { currentTheme, setTheme, type Theme } from '#lib/theme.ts';

	let { data, children } = $props();

	let theme = $state<Theme>('sun');
	let online = $state(true);

	onMount(() => {
		theme = currentTheme();
		online = navigator.onLine;
		const up = () => (online = true);
		const down = () => (online = false);
		window.addEventListener('online', up);
		window.addEventListener('offline', down);
		const stop = followLive();
		return () => {
			stop();
			window.removeEventListener('online', up);
			window.removeEventListener('offline', down);
		};
	});

	function toggleTheme() {
		theme = theme === 'sun' ? 'shade' : 'sun';
		setTheme(theme);
	}

	const links: { href: string; label: string; icon: IconName; officer?: boolean }[] = [
		{ href: '/cards/new', label: 'Flight card', icon: 'card' },
		{ href: '/rso', label: 'RSO', icon: 'shield', officer: true },
		{ href: '/lco', label: 'Pad board', icon: 'pad', officer: true },
		{ href: '/display', label: 'Display', icon: 'display' },
		{ href: '/stats', label: 'Stats', icon: 'chart' },
		{ href: '/settings', label: 'Settings', icon: 'gear', officer: true }
	];

	const bare = $derived(page.url.pathname.startsWith('/display'));
	const range = $derived(data.launch?.rangeStatus ?? 'closed');
	function active(href: string): boolean {
		const section = `/${href.split('/')[1]}`;
		const path = page.url.pathname;
		return path === section || path.startsWith(`${section}/`);
	}
</script>

<svelte:head>
	<title>{page.data.title ? `${page.data.title} · Padcall` : `Padcall · ${data.settings.clubName}`}</title>
</svelte:head>

{#if bare}
	{@render children()}
{:else}
	<a class="skip" href="#main">Skip to content</a>
	<header class="top no-print">
		<div class="wrap bar">
			<a class="brand" href="/" aria-label="Padcall home">
				<img src="/favicon.svg" alt="" width="36" height="36" />
				<span>
					<strong>Padcall</strong>
					<small>{data.settings.clubName}</small>
				</span>
			</a>

			<div class="launch">
				{#if data.launch}
					<span class="launch-name">{data.launch.name}</span>
					<span class="pill {range === 'open' ? 'ok' : range === 'hold' ? 'warn' : 'fail'}" data-testid="range-status">
						<Icon name={range === 'hold' ? 'pause' : range === 'open' ? 'play' : 'x'} size={14} />
						Range {range === 'open' ? 'open' : range === 'hold' ? 'on hold' : 'closed'}
					</span>
				{:else}
					<span class="pill">No launch open</span>
				{/if}
				{#if !online || !live.connected}
					<span class="pill warn" title="Changes from other devices may be delayed">
						{online ? 'Reconnecting…' : 'Offline'}
					</span>
				{/if}
			</div>

			<div class="tools">
				<button
					class="btn small ghost"
					onclick={toggleTheme}
					aria-label="Switch to {theme === 'sun' ? 'shade' : 'sun'} theme"
				>
					<Icon name={theme === 'sun' ? 'moon' : 'sun'} size={18} />
					<span class="hide-sm">{theme === 'sun' ? 'Shade' : 'Sun'}</span>
				</button>
				{#if data.pinSet}
					{#if data.officer}
						<form method="POST" action="/login?/logout">
							<button class="btn small ghost">Sign out</button>
						</form>
					{:else}
						<a class="btn small ghost" href="/login?next={encodeURIComponent(page.url.pathname)}">
							<Icon name="lock" size={18} /> Officer
						</a>
					{/if}
				{/if}
			</div>
		</div>
		<nav class="wrap nav" aria-label="Main">
			{#each links as link (link.href)}
				<a href={link.href} aria-current={active(link.href) ? 'page' : undefined}>
					<Icon name={link.icon} size={20} />
					{link.label}
					{#if link.officer && !data.officer}<Icon name="lock" size={14} label="Officers only" />{/if}
				</a>
			{/each}
		</nav>
	</header>

	{#if range === 'hold' && data.launch}
		<div class="hold-banner no-print" role="status">
			<Icon name="pause" /> RANGE ON HOLD · stay clear of the pads
		</div>
	{/if}

	<main id="main" class="wrap">
		{@render children()}
	</main>

	<footer class="wrap foot no-print">
		<span>Padcall {buildLabel(data.build)}</span>
		<span>
			Free software under the <a href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL-3.0</a> ·
			<a href="https://github.com/lobojoel2003/Padcall">source</a>
		</span>
	</footer>
{/if}

<style>
	.skip {
		position: absolute;
		left: -999px;
		top: 0;
		background: var(--ink);
		color: var(--bg);
		padding: 8px 12px;
		z-index: 10;
	}
	.skip:focus {
		left: 8px;
	}
	.top {
		border-bottom: 4px solid var(--line);
		background: var(--bg);
		position: sticky;
		top: 0;
		z-index: 5;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 16px;
		padding-top: 10px;
		padding-bottom: 6px;
		flex-wrap: wrap;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		text-decoration: none;
	}
	.brand span {
		display: flex;
		flex-direction: column;
		line-height: 1.05;
	}
	.brand strong {
		font-size: 1.35rem;
		font-weight: 900;
		letter-spacing: -0.02em;
	}
	.brand small {
		color: var(--muted);
		font-weight: 700;
		font-size: 0.78rem;
	}
	.launch {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: 1;
		flex-wrap: wrap;
	}
	.launch-name {
		font-weight: 800;
	}
	.tools {
		display: flex;
		gap: 8px;
		align-items: center;
	}
	.tools form {
		margin: 0;
	}
	.nav {
		display: flex;
		gap: 4px;
		overflow-x: auto;
		padding-bottom: 0;
		scrollbar-width: none;
	}
	.nav a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 10px 14px;
		font-weight: 800;
		text-decoration: none;
		white-space: nowrap;
		border-bottom: 5px solid transparent;
		margin-bottom: -4px;
	}
	.nav a[aria-current='page'] {
		border-bottom-color: var(--accent);
	}
	.nav a:hover {
		background: var(--bg-2);
	}
	.hold-banner {
		background: var(--warn-bg);
		color: var(--warn);
		border-bottom: 4px solid var(--warn);
		font-weight: 900;
		text-align: center;
		padding: 10px;
		letter-spacing: 0.04em;
		display: flex;
		justify-content: center;
		gap: 8px;
		align-items: center;
	}
	main {
		padding-top: 24px;
		padding-bottom: 48px;
		min-height: 60vh;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		border-top: 2px solid var(--line-soft);
		padding-top: 14px;
		padding-bottom: 28px;
		color: var(--muted);
		font-size: 0.85rem;
	}
	@media (max-width: 640px) {
		.hide-sm {
			display: none;
		}
		.brand small {
			display: none;
		}
	}
</style>
