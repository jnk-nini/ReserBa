// The colours a person can pick for their avatar. All are dark enough for
// white letters (WCAG AA). The key is what the database stores.
export const avatarColors = [
  { key: "green", label: "Green", hex: "#14392d" },
  { key: "blue", label: "Blue", hex: "#1e40af" },
  { key: "amber", label: "Brown", hex: "#92400e" },
  { key: "rose", label: "Red", hex: "#9f1239" },
  { key: "violet", label: "Purple", hex: "#5b21b6" },
  { key: "slate", label: "Grey", hex: "#334155" },
] as const;

// An inline style that overrides the default brand colour, or nothing.
export function avatarStyle(key: string | null | undefined) {
  const found = avatarColors.find((color) => color.key === key);
  return found ? { backgroundColor: found.hex, color: "#ffffff" } : undefined;
}
