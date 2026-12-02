import { avatarColors } from "@/lib/avatar";

// A row of colour dots. The radio buttons are real, so the keyboard and screen
// readers work; the dot shows a ring when chosen.
export default function AvatarPicker({ current }: { current: string | null }) {
  return (
    <fieldset className="label">
      <legend>Avatar colour</legend>
      <div className="flex flex-wrap gap-3">
        {avatarColors.map((color) => (
          <label key={color.key} className="cursor-pointer">
            <input
              type="radio"
              name="avatar_color"
              value={color.key}
              defaultChecked={(current ?? "green") === color.key}
              className="peer sr-only"
            />
            <span
              className="block size-10 rounded-full ring-ink ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-focus-visible:ring-2"
              style={{ backgroundColor: color.hex }}
            />
            <span className="sr-only">{color.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
