const KEYFRAMES: Keyframe[] = [
	{ transform: 'translateX(0)' },
	{ transform: 'translateX(-8px)' },
	{ transform: 'translateX(7px)' },
	{ transform: 'translateX(-5px)' },
	{ transform: 'translateX(3px)' },
	{ transform: 'translateX(0)' }
];

/**
 * Shakes an element briefly to signal invalid input. The red state lives in CSS
 * (`aria-invalid`), so people who prefer reduced motion still see it without the shake.
 */
export function shake(el: HTMLElement | undefined): void {
	if (!el) return;
	const reduced: boolean = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (reduced) return;
	el.animate(KEYFRAMES, { duration: 400, easing: 'ease-in-out' });
}
