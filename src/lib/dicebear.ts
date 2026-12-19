// Renders avatars with DiceBear in the browser. Each style definition is loaded only when first
// needed, so the page doesn't download every style up front.
import { Avatar as DiceBearAvatar, Style } from '@dicebear/core';
import type { StyleDefinition } from '@dicebear/core';
import type { AvatarStyle } from './avatars.ts';
import type { Avatar } from './types.ts';

type DefinitionModule = { default: unknown };

const LOADERS: Readonly<Record<AvatarStyle, () => Promise<DefinitionModule>>> = {
	thumbs: (): Promise<DefinitionModule> => import('@dicebear/styles/thumbs.json'),
	critters: (): Promise<DefinitionModule> => import('@dicebear/styles/critters.json'),
	moods: (): Promise<DefinitionModule> => import('@dicebear/styles/moods.json'),
	bears: (): Promise<DefinitionModule> => import('@dicebear/styles/bears.json'),
	cats: (): Promise<DefinitionModule> => import('@dicebear/styles/cats.json'),
	'pixel-art': (): Promise<DefinitionModule> => import('@dicebear/styles/pixel-art.json')
};

const styles: Map<AvatarStyle, Promise<Style>> = new Map();
const uris: Map<string, string> = new Map();

function loadStyle(name: AvatarStyle): Promise<Style> {
	let style: Promise<Style> | undefined = styles.get(name);
	if (!style) {
		style = LOADERS[name]().then(
			(mod: DefinitionModule): Style => new Style(mod.default as StyleDefinition)
		);
		styles.set(name, style);
	}
	return style;
}

/** Returns the avatar as a data: URI (allowed by the CSP's img-src), cached per avatar. */
export async function avatarUri(avatar: Avatar): Promise<string> {
	const key: string = `${avatar.style}:${avatar.seed}:${avatar.color}`;
	const cached: string | undefined = uris.get(key);
	if (cached) return cached;
	const style: Style = await loadStyle(avatar.style);
	const uri: string = new DiceBearAvatar(style, {
		seed: avatar.seed,
		backgroundColor: avatar.color
	}).toDataUri();
	uris.set(key, uri);
	return uri;
}
