<script lang="ts">
	import { STATUS_LABELS, type CardStatus } from '#lib/types.ts';

	let { status, pad = null }: { status: CardStatus; pad?: string | null } = $props();

	const tone: Record<CardStatus, string> = {
		submitted: 'info',
		approved: 'ok',
		rejected: 'fail',
		racked: 'solid',
		flown: '',
		scrubbed: 'warn'
	};
</script>

<span class="pill {tone[status]}" data-status={status}>
	{status === 'racked' && pad ? `On pad ${pad}` : STATUS_LABELS[status]}
</span>
