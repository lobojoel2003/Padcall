<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import CardForm from '#lib/components/CardForm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { formatCode } from '#lib/cardcode.ts';
	import type { CardInput } from '#lib/types.ts';

	let { data, form } = $props();
	let card = $state<CardInput>(untrack(() => structuredClone(form?.card ?? data.input)));
	let submitting = $state(false);
</script>

<div class="stack" style="--gap: 22px">
	<header>
		<p class="muted"><a href="/cards/{data.card.id}">← Card {formatCode(data.card.id)}</a></p>
		<h1>Edit card {formatCode(data.card.id)}</h1>
		{#if data.card.status === 'approved'}
			<div class="notice warn">This card already passed the safety check. Saving changes sends it back to the RSO.</div>
		{:else if data.card.status === 'rejected' && data.card.rsoReason}
			<div class="notice fail"><strong>RSO:</strong> {data.card.rsoReason}</div>
		{/if}
	</header>

	{#if form?.message}<div class="notice fail" role="alert">{form.message}</div>{/if}

	<form
		method="POST"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				submitting = false;
				await update({ reset: false });
			};
		}}
		novalidate
	>
		<CardForm bind:card units={data.settings.units} errors={form?.errors ?? {}} showErrors />
		<div class="row" style="justify-content: flex-end; margin-top: 18px">
			<a class="btn ghost" href="/cards/{data.card.id}">Cancel</a>
			<button class="btn primary big" disabled={submitting}><Icon name="check" /> Save and resubmit</button>
		</div>
	</form>
</div>
