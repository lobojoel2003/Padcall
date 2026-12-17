<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';

	let { data } = $props();
	let count = $state(10);
	const makerUrl = $derived(
		`https://lobojoel2003.github.io/Padcall/?club=${encodeURIComponent(data.settings.clubName)}&field=${encodeURIComponent(data.settings.fieldUrl)}&units=${data.settings.units}`
	);
</script>

<svelte:head><title>Print cards · Padcall</title></svelte:head>

<div class="stack" style="--gap: 24px; max-width: 820px">
	<h1>Paper flight cards</h1>
	<p>
		Paper works where screens don’t. Every card carries a code and a QR code, so whatever is written on paper can be
		brought into Padcall at the RSO table.
	</p>

	<section class="panel stack">
		<h2>Blank cards for the prep table</h2>
		<p>
			Each blank card has its own pre-printed code. Flyers fill it in by hand; when the RSO scans it, Padcall asks for
			the details to be typed in once.
		</p>
		<form class="row" method="GET" action="/print/blank.pdf" target="_blank">
			<label class="field" style="max-width: 160px">
				Cards
				<select name="count" bind:value={count}>
					{#each [2, 10, 20, 50, 100] as n (n)}<option value={n}>{n} ({n / 2} pages)</option>{/each}
				</select>
			</label>
			<button class="btn primary" style="align-self: end"><Icon name="print" /> Print blank cards</button>
		</form>
	</section>

	<section class="panel stack">
		<h2>Cards printed at home</h2>
		<p>
			Flyers can fill in a card before launch day with the online card maker. It works offline, needs no account, and
			the QR code carries the whole card, so nothing has to be online at the field.
		</p>
		<p><a class="btn" href={makerUrl} rel="noopener">Open the card maker</a></p>
		<p class="small muted">
			Share this link on the club website so cards print with your club name and field address: <code>{makerUrl}</code>
		</p>
	</section>
</div>
