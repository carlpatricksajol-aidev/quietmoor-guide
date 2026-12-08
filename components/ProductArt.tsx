// One product of the range, cut out, standing on a common baseline.
// The five pictures are the same size but the things in them are not: each has its own
// scale and its own drop, so side by side the two tins look the same real size, the
// notebook, the kit and the box look right next to them, and all five stand on one shelf.
// `unit` is the height of the Evening Blend tin on screen; everything else follows from it.
import Image, { type StaticImageData } from "next/image";
import type { CSSProperties } from "react";
import { CUT } from "@/lib/photos";
import type { ProductId } from "@/lib/products";

type Art = {
  src: StaticImageData;
  alt: string;
  k: number; // picture height, in units: real height / the share of the picture the thing fills
  drop: number; // the empty share of the picture under the thing
  wide: number; // how wide the thing is, in units, so a row can leave room for it
};

// Measured from the files: the thing's box inside each 1100 x 1352 picture.
const ART: Record<ProductId, Art> = {
  "evening-blend": { src: CUT.tin, alt: "A charcoal tin of Quietmoor Evening Blend", k: 1.27, drop: 0.091, wide: 0.57 },
  "day-blend": { src: CUT.day, alt: "An off-white tin of Quietmoor Day Blend", k: 1.397, drop: 0.136, wide: 0.57 },
  "night-notes": {
    src: CUT.notes,
    alt: "The Night Notes notebook in charcoal cloth, with its pencil",
    k: 1.43,
    drop: 0.104,
    wide: 0.74,
  },
  "quiet-kit": {
    src: CUT.kit,
    alt: "The Quiet Kit tin with a charcoal sleep mask and two earplugs",
    k: 1.16,
    drop: 0.141,
    wide: 0.78,
  },
  "phone-rest": {
    src: CUT.phone,
    alt: "The Phone Rest box, open, with a phone charging inside",
    k: 1.145,
    drop: 0.138,
    wide: 0.83,
  },
};

export function ProductArt({
  id,
  disc = false,
  sizes = "200px",
  decorative = false,
}: {
  id: ProductId;
  disc?: boolean; // the flat circle behind it
  sizes?: string;
  decorative?: boolean; // the name is in text right beside it
}) {
  const art = ART[id];
  const style = { "--k": art.k, "--drop": art.drop, "--wide": art.wide } as CSSProperties;
  return (
    <span className="part" style={style} data-product={id}>
      {disc ? <i className="part__disc" aria-hidden="true" /> : null}
      <i className="part__shadow" aria-hidden="true" />
      <Image src={art.src} alt={decorative ? "" : art.alt} sizes={sizes} />
    </span>
  );
}
