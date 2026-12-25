/** GLSL for the colour of the mist in a direction: the place's own, warmer towards the glow.
 * The glow sits ahead of the rider, low and far away, so the road always leads towards the light. */
export const MIST_COLOUR = /* glsl */ `
vec3 mistColour( vec3 ray, vec3 base ) {
	float glow = pow( max( dot( ray, normalize( vec3( 0.62, 0.05, -0.78 ) ) ), 0.0 ), 5.0 );
	return base + ( vec3( 1.0, 0.9, 0.72 ) - base ) * glow * 0.42;
}
`;
