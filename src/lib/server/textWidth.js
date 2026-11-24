/**
 * Advance widths of the chart's display font (Unbounded 500), in thousandths of an em, for the
 * characters a label or project name may hold once uppercased: each is the advance Chrome
 * renders at 1000px, plus half the most that kerning widens any pair with that character
 * (Unbounded widens a few pairs, by up to 0.052em for `_,`), rounded up. So the advances of a
 * text add up to at least its rendered width.
 */
const ADVANCE = {
	0: 909,
	1: 507,
	2: 812,
	3: 821,
	4: 832,
	5: 791,
	6: 841,
	7: 734,
	8: 873,
	9: 841,
	A: 938,
	B: 865,
	C: 923,
	D: 911,
	E: 780,
	F: 755,
	G: 955,
	H: 924,
	I: 323,
	J: 792,
	K: 855,
	L: 755,
	M: 1206,
	N: 954,
	O: 956,
	P: 808,
	Q: 967,
	R: 830,
	S: 823,
	T: 805,
	U: 870,
	V: 916,
	W: 1340,
	X: 848,
	Y: 900,
	Z: 791,
	' ': 256,
	'.': 279,
	',': 308,
	'-': 361,
	'(': 363,
	')': 363,
	'/': 447,
	'&': 925,
	"'": 255,
	'+': 620,
	'!': 305,
	'?': 691,
	'#': 842,
	'%': 1252,
	':': 311,
	';': 320,
	'*': 540,
	'@': 1031,
	_: 508,
	'=': 620,
	'<': 620,
	'>': 620,
	'[': 409,
	']': 409,
	'{': 443,
	'}': 443,
	'|': 298,
	'~': 620,
	'^': 620,
	$: 788,
	'’': 283
};
/** A character missing from the table may be drawn by a fallback font, wider than any here. */
const UNKNOWN = 2000;

/**
 * An upper bound, in px, for the width of `text` rendered uppercase in Unbounded 500 at `size`
 * px with `spacing` em of letter spacing, which Chrome adds after every character. The extra
 * half pixel covers Chrome placing glyphs at fractions of a pixel.
 */
export const textWidth = (text, size, spacing) => {
	const chars = [...text.toUpperCase()];
	const em = chars.reduce((sum, c) => sum + (ADVANCE[c] ?? UNKNOWN), 0) / 1000;
	return Math.ceil(size * (em + chars.length * spacing) + 0.5);
};
