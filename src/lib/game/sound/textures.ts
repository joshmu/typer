/** Every sound that is not a note. */
import { SeededRandom } from "./seeded-random";
import type { Texture } from "./texture-parts";
import { EVENT_TEXTURES } from "./textures-events";
import { TOUCH_TEXTURES } from "./textures-touch";
import { WORD_TEXTURES } from "./textures-words";
import { evenOut, type Samples, silence } from "./waveforms";

const TEXTURES = {
	...WORD_TEXTURES,
	...TOUCH_TEXTURES,
	...EVENT_TEXTURES,
} satisfies Record<string, Texture>;

export type TextureName = keyof typeof TEXTURES;

export const TEXTURE_NAMES = Object.keys(TEXTURES) as TextureName[];

/**
 * The name seeds the noise, so renaming a texture changes how it sounds. Each
 * `take` is the same sound drawn with other random numbers.
 */
export function makeTexture(
	name: TextureName,
	take: number,
	sampleRate: number,
): Samples {
	let seed = 7;
	for (const letter of name) {
		seed = Math.imul(seed, 33) + letter.charCodeAt(0);
	}
	const texture: Texture = TEXTURES[name];
	const clip = silence(texture.seconds, sampleRate);
	texture.draw(clip, new SeededRandom(seed + take * 977));
	return evenOut(clip.samples, sampleRate);
}
