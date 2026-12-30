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

const photo = (id: string, name: string): Scenery => ({ id, name, photo: { file: `${id}.webp`, top: 45, bottom: -45 } });

export const SCENERY: Scenery[] = [
  photo('alps', 'Alpine valley'),
  photo('forest', 'Forest edge'),
  photo('lake', 'Lake pier'),
  photo('beach', 'Beach'),
  photo('city', 'City rooftops'),
  photo('snow', 'Snowy hillside'),
  { id: 'hills', name: 'Drawn hills' },
];

export const sceneryById = (id: string): Scenery => SCENERY.find((s) => s.id === id) ?? SCENERY[0]!;
