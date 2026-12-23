/** x = forward, y = up, z = toward the viewer's side. Units are centimetres. */
export type V3 = [x: number, y: number, z: number]

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V3) => Math.hypot(...a)
export const dist = (a: V3, b: V3) => len(sub(a, b))
export const unit = (a: V3): V3 => mul(a, 1 / (len(a) || 1))
export const mix = (a: V3, b: V3, t: number): V3 => add(a, mul(sub(b, a), t))
/** The part of `a` at right angles to the unit vector `n`, as a unit vector. */
export const across = (a: V3, n: V3): V3 => unit(sub(a, mul(n, dot(a, n))))
