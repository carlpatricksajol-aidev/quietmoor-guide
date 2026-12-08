// The brand pictures, imported so the build knows each file's size and gives it a
// content-hashed address. Replace a file in public/brand and the next build serves the new
// picture at a new address: no stale copy can linger in an image cache.
// All of them were made with an image model. The people in them are not customers.
import bedroom from "@/public/brand/bedroom.webp";
import bedside from "@/public/brand/bedside.webp";
import cutDay from "@/public/brand/cut/day.webp";
import cutDuo from "@/public/brand/cut/duo.webp";
import cutKit from "@/public/brand/cut/kit.webp";
import cutNotes from "@/public/brand/cut/notes.webp";
import cutOpen from "@/public/brand/cut/open.webp";
import cutPhone from "@/public/brand/cut/phone.webp";
import cutTin from "@/public/brand/cut/tin.webp";
import hand from "@/public/brand/hand.webp";
import hero from "@/public/brand/hero.webp";
import man from "@/public/brand/man.webp";
import morning from "@/public/brand/morning.webp";
import morningUp from "@/public/brand/morning-up.webp";
import useDay from "@/public/brand/use-day.webp";
import useKit from "@/public/brand/use-kit.webp";
import useNotes from "@/public/brand/use-notes.webp";
import usePhone from "@/public/brand/use-phone.webp";
import stir from "@/public/brand/stir.webp";
import woman from "@/public/brand/woman.webp";

// Photographs: rectangular, used in the collage, the range and beside the quiz.
export const PHOTO = { bedroom, bedside, hand, hero, man, morning, morningUp, stir, woman } as const;

// Each product of the range in use, for its slide.
export const IN_USE = {
  "evening-blend": { src: stir, alt: "A hand stirs a mug of the warm drink beside the open tin, seen from above" },
  "day-blend": { src: useDay, alt: "The Day Blend tin and a mug on a desk after lunch" },
  "night-notes": { src: useNotes, alt: "Someone writes a short list in the Night Notes notebook in bed" },
  "quiet-kit": { src: useKit, alt: "The Quiet Kit tin on a bedside table and its sleep mask on the pillow" },
  "phone-rest": { src: usePhone, alt: "A hand lowers a phone into the Phone Rest box on a hallway shelf" },
} as const;

// The products cut out on a transparent ground: the tin with a mug and spoon, the open tin
// with a scoop, the tin alone, and the four other products of the range. These sit straight
// on the page, never in a box.
export const CUT = {
  duo: cutDuo,
  open: cutOpen,
  tin: cutTin,
  day: cutDay,
  notes: cutNotes,
  kit: cutKit,
  phone: cutPhone,
} as const;
