export type Theme = 'sun' | 'shade';

const KEY = 'padcall:theme';

export function currentTheme(): Theme {
	return document.documentElement.dataset.theme === 'shade' ? 'shade' : 'sun';
}

export function setTheme(theme: Theme): void {
	document.documentElement.dataset.theme = theme;
	try {
		localStorage.setItem(KEY, theme);
	} catch {
		/* private mode */
	}
	const meta = document.querySelector('meta[name="theme-color"]');
	meta?.setAttribute('content', theme === 'shade' ? '#0d0f12' : '#ffffff');
}
