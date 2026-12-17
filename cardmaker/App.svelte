<script lang="ts">
	/**
	 * Padcall card maker: a static page flyers use at home. The card never
	 * leaves the browser; the printed QR code carries it to the field.
	 *
	 * URL parameters: club (name), field (field computer address), units.
	 */
	import CardForm from '#lib/components/CardForm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { buildLabel } from '#lib/build.ts';
	import { emptyCard, validateCard } from '#lib/card.ts';
	import { cardUrl, encodeCard, formatCode, newCardCode, normalizeCode } from '#lib/cardcode.ts';
	import type { CardInput, Units } from '#lib/types.ts';

	const params = new URLSearchParams(location.search);
	const clubName = params.get('club')?.slice(0, 80) || 'Rocketry club';
	const fieldUrl = (() => {
		try {
			return new URL(params.get('field') || 'http://padcall.local').origin;
		} catch {
			return 'http://padcall.local';
		}
	})();
	const units: Units = params.get('units') === 'metric' ? 'metric' : 'imperial';

	const ID_KEY = 'padcall:maker:id';
	let id = $state(normalizeCode(localStorage.getItem(ID_KEY) ?? '') ?? newCardCode());
	$effect(() => localStorage.setItem(ID_KEY, id));

	let card = $state<CardInput>(emptyCard());
	let tried = $state(false);
	let busy = $state(false);
	let error = $state('');
	const errors = $derived(validateCard(card));
	const valid = $derived(Object.keys(errors).length === 0);

	async function download() {
		tried = true;
		error = '';
		if (!valid) {
			error = 'Fill in the highlighted fields first.';
			return;
		}
		busy = true;
		try {
			const { renderCardsPdf } = await import('#lib/pdf.ts');
			const cleaned = { ...card, motors: card.motors.filter((m) => m.designation.trim()) };
			const bytes = await renderCardsPdf([{ id, card: cleaned, qrText: cardUrl(fieldUrl, encodeCard(id, cleaned)) }], {
				clubName,
				units,
				fieldUrl
			});
			const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
			const a = document.createElement('a');
			a.href = url;
			a.download = `flight-card-${id}.pdf`;
			a.click();
			setTimeout(() => URL.revokeObjectURL(url), 10_000);
		} catch (e) {
			error = e instanceof Error ? e.message : 'The card could not be made.';
		} finally {
			busy = false;
		}
	}

	function another() {
		id = newCardCode();
		tried = false;
		error = '';
	}
</script>

<header class="top">
	<div class="wrap bar">
		<img src="./favicon.svg" alt="" width="40" height="40" />
		<div>
			<strong>Padcall card maker</strong>
			<span>{clubName}</span>
		</div>
	</div>
</header>

<main class="wrap stack" style="--gap: 22px">
	<section class="intro">
		<h1>Make your flight card before launch day</h1>
		<p>
			Fill it in, download the PDF and print it. At the field the RSO scans the QR code and your card is checked in,
			even with no signal. Nothing you type here is sent anywhere: it stays in this browser.
		</p>
		<p class="code-line">
			Card code <strong class="mono">{formatCode(id)}</strong>
			<button class="btn small ghost" onclick={another}>New code</button>
		</p>
	</section>

	<CardForm bind:card {units} draftKey="padcall:maker:draft" showErrors={tried} />

	{#if error}<p class="notice fail" role="alert">{error}</p>{/if}

	<div class="actions">
		<button class="btn primary big" onclick={download} disabled={busy}>
			<Icon name="download" />
			{busy ? 'Making PDF…' : 'Download printable card'}
		</button>
	</div>

	<p class="small muted">
		One card per flight. Print at 100% scale on US Letter; each sheet holds two cards. Cards print for
		<span class="mono">{fieldUrl.replace(/^https?:\/\//, '')}</span>.
	</p>
</main>

<footer class="wrap foot">
	<span>Padcall {buildLabel()}</span>
	<a href="https://github.com/lobojoel2003/Padcall">Source (AGPL-3.0)</a>
</footer>

<style>
	.top {
		border-bottom: 4px solid var(--line);
		padding: 12px 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.bar div {
		display: flex;
		flex-direction: column;
		line-height: 1.1;
	}
	.bar strong {
		font-size: 1.3rem;
		font-weight: 900;
	}
	.bar span {
		color: var(--muted);
		font-weight: 700;
		font-size: 0.9rem;
	}
	main {
		padding-top: 24px;
		padding-bottom: 40px;
	}
	.intro p {
		max-width: 70ch;
	}
	.code-line {
		display: flex;
		align-items: center;
		gap: 10px;
		font-weight: 700;
	}
	.code-line strong {
		font-size: 1.3rem;
		letter-spacing: 0.08em;
	}
	.actions {
		position: sticky;
		bottom: 0;
		padding: 16px 0;
		background: linear-gradient(transparent, var(--bg) 30%);
		display: flex;
		justify-content: flex-end;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		border-top: 2px solid var(--line-soft);
		padding-top: 14px;
		padding-bottom: 28px;
		color: var(--muted);
		font-size: 0.85rem;
	}
</style>
