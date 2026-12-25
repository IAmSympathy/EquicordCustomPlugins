export type Rgb = readonly [number, number, number];

export function parseHex(value: string | undefined): Rgb | undefined {
    const digits = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(value?.trim() ?? "")?.[1];
    if (!digits) return;
    const full = digits.length === 3 ? [...digits].map(d => d + d).join("") : digits;
    const int = parseInt(full, 16);
    return [int >> 16, (int >> 8) & 0xff, int & 0xff];
}

export const isHexColor = (value: string) => Boolean(parseHex(value)) || "Enter a color like #2494db.";

export const toInt = ([r, g, b]: Rgb) => (r << 16) | (g << 8) | b;

export const toHex = (rgb: Rgb) => `#${toInt(rgb).toString(16).padStart(6, "0")}`;

/** `percent` 0 is all `from`, 100 is all `to`. */
export function mix(from: Rgb, to: Rgb, percent: number): Rgb {
    const at = (i: 0 | 1 | 2) => Math.round(from[i] + (to[i] - from[i]) * percent / 100);
    return [at(0), at(1), at(2)];
}

export const withOpacity = ([r, g, b]: Rgb, percent: number) => `rgba(${r}, ${g}, ${b}, ${percent / 100})`;
