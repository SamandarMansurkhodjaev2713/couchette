/** How a carriage moves: numbers and derivation in docs/MOTION.md. */
export const CRUISE = 25; // m/s
export const RAIL = 36; // m between joints
const WHEELBASE = 2.56;
const BOGIES = [0, 18]; // ours and the far one, metres behind us
const TAU = Math.PI * 2;

export interface Ride {
  roll: number;
  side: number;
  heave: number;
  pitch: number;
  kick: number;
}

/** Vertical answer of the body to one axle dropping over a joint t seconds ago. */
const strike = (t: number): number =>
  t < 0 || t > 0.5 ? 0 : Math.exp(-t / 0.055) * Math.sin(TAU * 9 * t);

export function ride(time: number, dist: number, v: number, out: Ride): Ride {
  const k = v / CRUISE;
  out.roll =
    k * (0.0052 * Math.sin((TAU * time) / 1.6) + 0.0028 * Math.sin((TAU * time) / 2.7 + 1.3));
  out.side =
    k * (0.0075 * Math.sin((TAU * time) / 1.6 + 0.7) + 0.003 * Math.sin((TAU * time) / 0.93));
  out.heave = k * 0.0022 * Math.sin((TAU * time) / 0.81);
  let kick = 0;
  if (v > 1)
    BOGIES.forEach((b, i) => {
      for (const axle of [0, WHEELBASE]) {
        const since = (((dist - b - axle) % RAIL) + RAIL) % RAIL;
        kick += strike(since / v) * (i ? 0.35 : 1);
      }
    });
  out.kick = kick * Math.min(1, k * 1.2);
  out.pitch = out.kick * 0.0021;
  return out;
}

/** Number of joints our own bogie has crossed: a change means it is time to sound the double beat. */
export const joints = (dist: number): number => Math.floor(dist / RAIL);
