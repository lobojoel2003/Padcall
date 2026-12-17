<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';

	let { data, form } = $props();
</script>

<div class="panel login">
	<h1><Icon name="lock" size={30} /> Officer sign-in</h1>
	<p class="muted">The RSO table, pad board and settings need the club’s officer PIN.</p>
	{#if form?.message}<p class="notice fail" role="alert">{form.message}</p>{/if}
	<form method="POST" action="?/login" class="stack">
		<input type="hidden" name="next" value={form?.next ?? data.next} />
		<label class="field">
			PIN
			<!-- svelte-ignore a11y_autofocus -->
			<input
				name="pin"
				type="password"
				inputmode="numeric"
				autocomplete="current-password"
				pattern="[0-9]*"
				required
				autofocus
				class="pin"
			/>
		</label>
		<button class="btn primary big block">Sign in</button>
	</form>
</div>

<style>
	.login {
		max-width: 440px;
		margin: 40px auto;
	}
	.login h1 {
		display: flex;
		gap: 10px;
		align-items: center;
	}
	.pin {
		font-size: 2rem;
		letter-spacing: 0.4em;
		text-align: center;
	}
</style>
