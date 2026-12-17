/**
 * Speech for PA calls. Uses the device's own voices, which work offline on
 * Android, iOS, Windows and macOS.
 */
export function canSpeak(): boolean {
	return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speak(text: string, rate = 1): boolean {
	if (!canSpeak()) return false;
	window.speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(text);
	utterance.rate = Math.min(2, Math.max(0.5, rate));
	utterance.lang = 'en-US';
	const voices = window.speechSynthesis.getVoices();
	const preferred =
		voices.find((v) => v.lang.startsWith('en') && v.localService) ?? voices.find((v) => v.lang.startsWith('en'));
	if (preferred) utterance.voice = preferred;
	window.speechSynthesis.speak(utterance);
	return true;
}

export function stopSpeaking(): void {
	if (canSpeak()) window.speechSynthesis.cancel();
}
