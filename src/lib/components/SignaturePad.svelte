<script lang="ts">
	import { onMount } from 'svelte';

	let { value = $bindable(null), label = 'Signature' }: { value?: string | null; label?: string } = $props();

	let canvas = $state<HTMLCanvasElement>();
	let drawing = false;
	let dirty = $state(false);
	let last: { x: number; y: number } | null = null;

	function ctx() {
		return canvas?.getContext('2d') ?? null;
	}

	function resize() {
		if (!canvas) return;
		const ratio = Math.max(1, window.devicePixelRatio || 1);
		const rect = canvas.getBoundingClientRect();
		canvas.width = Math.round(rect.width * ratio);
		canvas.height = Math.round(rect.height * ratio);
		const c = ctx();
		if (!c) return;
		c.scale(ratio, ratio);
		c.lineWidth = 3;
		c.lineCap = 'round';
		c.lineJoin = 'round';
		c.strokeStyle = '#000';
		clear();
	}

	function point(e: PointerEvent) {
		const rect = canvas!.getBoundingClientRect();
		return { x: e.clientX - rect.left, y: e.clientY - rect.top };
	}

	function down(e: PointerEvent) {
		e.preventDefault();
		canvas!.setPointerCapture(e.pointerId);
		drawing = true;
		last = point(e);
		const c = ctx()!;
		c.beginPath();
		c.arc(last.x, last.y, 1.4, 0, Math.PI * 2);
		c.fillStyle = '#000';
		c.fill();
	}

	function move(e: PointerEvent) {
		if (!drawing || !last) return;
		const p = point(e);
		const c = ctx()!;
		c.beginPath();
		c.moveTo(last.x, last.y);
		c.lineTo(p.x, p.y);
		c.stroke();
		last = p;
		dirty = true;
	}

	function up() {
		if (!drawing) return;
		drawing = false;
		last = null;
		dirty = true;
		value = exportImage();
	}

	/** A small PNG: enough to recognise a signature, small enough to store. */
	function exportImage(): string | null {
		if (!canvas) return null;
		const out = document.createElement('canvas');
		out.width = 360;
		out.height = Math.round((360 * canvas.height) / canvas.width);
		const c = out.getContext('2d');
		if (!c) return null;
		c.fillStyle = '#fff';
		c.fillRect(0, 0, out.width, out.height);
		c.drawImage(canvas, 0, 0, out.width, out.height);
		return out.toDataURL('image/png');
	}

	export function clear() {
		const c = ctx();
		if (!c || !canvas) return;
		c.save();
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.fillStyle = '#fff';
		c.fillRect(0, 0, canvas.width, canvas.height);
		c.restore();
		dirty = false;
		value = null;
	}

	onMount(() => {
		resize();
		const observer = new ResizeObserver(() => {
			if (!dirty) resize();
		});
		observer.observe(canvas!);
		return () => observer.disconnect();
	});
</script>

<div class="pad">
	<div class="row spread">
		<span class="label">{label}</span>
		<button type="button" class="btn small ghost" onclick={clear} disabled={!dirty}>Clear</button>
	</div>
	<canvas
		bind:this={canvas}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
		aria-label="{label}: draw with a finger or stylus"
		data-testid="signature"
	></canvas>
	<span class="line" aria-hidden="true">✕</span>
</div>

<style>
	.pad {
		position: relative;
		display: grid;
		gap: 6px;
	}
	.label {
		font-weight: 800;
	}
	canvas {
		width: 100%;
		height: 150px;
		background: #fff;
		border: 3px solid var(--line);
		border-radius: 12px;
		touch-action: none;
		cursor: crosshair;
	}
	.line {
		position: absolute;
		left: 14px;
		bottom: 22px;
		color: #888;
		pointer-events: none;
		font-weight: 900;
	}
</style>
