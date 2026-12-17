<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';

	let { onresult, busy = false }: { onresult: (text: string) => void; busy?: boolean } = $props();

	let video = $state<HTMLVideoElement>();
	let stream: MediaStream | null = null;
	let running = $state(false);
	let message = $state('');
	let code = $state('');
	let frame = 0;
	let canvas: HTMLCanvasElement | null = null;

	type Detector = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };

	const canStream =
		typeof window !== 'undefined' && window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia);

	async function decodeImage(source: CanvasImageSource, width: number, height: number): Promise<string | null> {
		const Native = (globalThis as unknown as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector;
		if (Native) {
			try {
				const found = await new Native({ formats: ['qr_code'] }).detect(source);
				if (found[0]?.rawValue) return found[0].rawValue;
			} catch {
				/* fall back to jsQR */
			}
		}
		const scale = Math.min(1, 1600 / Math.max(width, height));
		const w = Math.round(width * scale);
		const h = Math.round(height * scale);
		canvas ??= document.createElement('canvas');
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext('2d', { willReadFrequently: true });
		if (!ctx) return null;
		ctx.drawImage(source, 0, 0, w, h);
		const { default: jsQR } = await import('jsqr');
		const result = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
		return result?.data ?? null;
	}

	async function start() {
		message = '';
		try {
			stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
			running = true;
			await Promise.resolve();
			if (!video) return;
			video.srcObject = stream;
			await video.play();
			tick();
		} catch {
			message = 'The camera is not available. Use “Photo” or type the code instead.';
			stop();
		}
	}

	function tick() {
		if (!running || !video) return;
		frame = requestAnimationFrame(async () => {
			if (video && video.readyState >= 2) {
				const text = await decodeImage(video, video.videoWidth, video.videoHeight);
				if (text) {
					stop();
					onresult(text);
					return;
				}
			}
			setTimeout(tick, 180);
		});
	}

	function stop() {
		running = false;
		cancelAnimationFrame(frame);
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
	}

	async function fromPhoto(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		message = 'Reading the photo…';
		try {
			const bitmap = await createImageBitmap(file);
			const text = await decodeImage(bitmap, bitmap.width, bitmap.height);
			message = text ? '' : 'No QR code found in that photo. Hold the card flat and fill the frame.';
			if (text) onresult(text);
		} catch {
			message = 'Could not read that photo.';
		}
	}

	function submitCode(e: SubmitEvent) {
		e.preventDefault();
		if (code.trim()) onresult(code.trim());
	}

	// Release the camera when the scanner leaves the page (browser only).
	onMount(() => stop);
</script>

<div class="scanner">
	{#if running}
		<div class="viewer">
			<video bind:this={video} playsinline muted></video>
			<div class="frame" aria-hidden="true"></div>
			<button type="button" class="btn small stop" onclick={stop}><Icon name="x" size={18} /> Stop</button>
		</div>
	{/if}

	<div class="row actions">
		{#if canStream && !running}
			<button type="button" class="btn primary big" onclick={start} disabled={busy}>
				<Icon name="scan" /> Scan QR code
			</button>
		{/if}
		<label class="btn big" class:primary={!canStream} aria-disabled={busy}>
			<Icon name="camera" /> Photo of card
			<input class="sr-only" type="file" accept="image/*" capture="environment" onchange={fromPhoto} disabled={busy} />
		</label>
	</div>

	<form class="manual" onsubmit={submitCode}>
		<label class="field">
			Or type the card code
			<span class="row" style="--gap: 8px; flex-wrap: nowrap">
				<input
					class="mono code"
					placeholder="K7Q-4M2"
					autocapitalize="characters"
					autocomplete="off"
					spellcheck="false"
					maxlength="12"
					bind:value={code}
					data-testid="code-input"
				/>
				<button class="btn" disabled={busy || !code.trim()}>Open</button>
			</span>
		</label>
	</form>

	{#if message}<p class="notice warn small" role="status">{message}</p>{/if}
</div>

<style>
	.scanner {
		display: grid;
		gap: 14px;
	}
	.viewer {
		position: relative;
		border: 3px solid var(--line);
		border-radius: 14px;
		overflow: hidden;
		background: #000;
		max-width: 520px;
	}
	video {
		display: block;
		width: 100%;
		aspect-ratio: 4 / 3;
		object-fit: cover;
	}
	.frame {
		position: absolute;
		inset: 15%;
		border: 4px solid #fff;
		border-radius: 12px;
		box-shadow: 0 0 0 999px rgb(0 0 0 / 0.35);
	}
	.stop {
		position: absolute;
		right: 10px;
		top: 10px;
	}
	.actions label {
		position: relative;
	}
	.code {
		font-size: 1.3rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		max-width: 220px;
	}
</style>
