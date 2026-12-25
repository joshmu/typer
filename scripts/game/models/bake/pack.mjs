const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const toByte = (share) => Math.round(share * 255);

/** Low bytes first and then high bytes: they zip far smaller apart. */
function splitBytes(bytes) {
	const half = bytes.length / 2;
	const split = Buffer.alloc(bytes.length);
	for (let i = 0; i < half; i++) {
		split[i] = bytes[i * 2];
		split[half + i] = bytes[i * 2 + 1];
	}
	return split;
}

/** Arrays as the game reads them: one component after another, each number as its difference from the one before, which zips well. */
export class Packer {
	/** What each array is, for the header: [kind of number, numbers to a point, how many]. */
	contents = {};
	chunks = [];

	/** `span`: a position of 1 stands for this many units. */
	constructor(span) {
		this.span = span;
	}

	put(key, source, Numbers, size, convert = (value) => value) {
		const packed = new Numbers(source.length);
		const count = source.length / size;
		for (let component = 0; component < size; component++) {
			let last = 0;
			for (let i = 0; i < count; i++) {
				const value = convert(source[i * size + component]);
				packed[component * count + i] = value - last;
				last = value;
			}
		}
		this.contents[key] = [Numbers.name, size, source.length];
		const bytes = Buffer.from(packed.buffer);
		this.chunks.push(
			Numbers.BYTES_PER_ELEMENT === 2 ? splitBytes(bytes) : bytes,
		);
	}

	/** One set of points. Colour goes by its square root, which spends the bytes on the dark end; the shader squares it again. */
	points(prefix, points) {
		const { position, normal, color, skinIndex, skinWeight, info } = points;
		this.put(`${prefix}position`, position, Int16Array, 3, (value) =>
			Math.round(clamp(value / this.span, -1, 1) * 32767),
		);
		this.put(`${prefix}normal`, normal, Int8Array, 3, (value) =>
			Math.round(value * 127),
		);
		const colors = color.map((value, i) => {
			const share = clamp(value, 0, 1);
			const isShade = i % 4 === 3;
			return toByte(isShade ? share : Math.sqrt(share));
		});
		this.put(`${prefix}color`, colors, Uint8Array, 4);
		this.put(`${prefix}skinIndex`, skinIndex, Uint8Array, 4);
		this.put(`${prefix}skinWeight`, skinWeight, Uint8Array, 4, toByte);
		this.put(`${prefix}info`, info, Uint8Array, 4);
	}
}
