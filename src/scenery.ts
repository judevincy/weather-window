/**
 * Scenery in front of the live sky. "hills" is drawn by the shader; photo scenes are
 * 360° cut-outs (transparent sky) spanning `top`..`bottom` degrees of elevation,
 * stored in public/scenery/ at power-of-two sizes.
 */
export interface Scenery {
  id: string;
  name: string;
  photo?: { file: string; top: number; bottom: number };
}

export const SCENERY: Scenery[] = [{ id: 'hills', name: 'Drawn hills' }];

export const sceneryById = (id: string): Scenery => SCENERY.find((s) => s.id === id) ?? SCENERY[0]!;
