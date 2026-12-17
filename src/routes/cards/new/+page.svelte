<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import CardForm from '#lib/components/CardForm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { emptyCard } from '#lib/card.ts';
	import { formatCode } from '#lib/cardcode.ts';
	import type { CardInput } from '#lib/types.ts';

	let { data, form } = $props();

	const DRAFT = 'padcall:draft:new';
	let card = $state<CardInput>(untrack(() => form?.card ?? emptyCard()));
	let submitting = $state(false);
	let tried = $state(false);
</script>

<div class="stack" style="--gap: 22px">
	<header class="row spread">
		<div>
			<h1>{data.paperId ? `Transcribe paper card ${formatCode(data.paperId)}` : 'Fill in a flight card'}</h1>
			<p class="muted">
				{#if data.paperId}
					Type in what the flyer wrote on the pre-printed card. The card keeps its code.
				{:else}
					One card per flight. When you are done, take the rocket and this card to the RSO table.
				{/if}
			</p>
		</div>
		<a class="btn ghost" href="/print"><Icon name="print" /> Blank paper cards</a>
	</header>

	{#if !data.launch}
		<div class="notice warn">
			No launch is open yet, so cards cannot be submitted. An officer can open today’s launch in
			<a href="/settings">Settings</a>. You can still print a card at home with the card maker.
		</div>
	{/if}

	{#if form?.message}
		<div class="notice fail" role="alert">{form.message}</div>
	{/if}

	<form
		method="POST"
		use:enhance={() => {
			submitting = true;
			tried = true;
			return async ({ result, update }) => {
				submitting = false;
				if (result.type === 'redirect') localStorage.removeItem(DRAFT);
				await update({ reset: false });
			};
		}}
		novalidate
	>
		{#if data.paperId}<input type="hidden" name="paperId" value={data.paperId} />{/if}
		<CardForm
			bind:card
			units={data.settings.units}
			errors={form?.errors ?? {}}
			draftKey={data.paperId ? null : DRAFT}
			showErrors={tried}
		/>
		<div class="submit-bar">
			<button class="btn primary big" disabled={submitting || !data.launch} data-testid="submit-card">
				<Icon name="check" />
				{submitting ? 'Submitting…' : 'Submit card'}
			</button>
		</div>
	</form>
</div>

<style>
	.submit-bar {
		position: sticky;
		bottom: 0;
		padding: 16px 0;
		background: linear-gradient(transparent, var(--bg) 30%);
		margin-top: 18px;
		display: flex;
		justify-content: flex-end;
	}
</style>
