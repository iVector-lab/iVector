"use client";

import Image from "next/image";
import { useState } from "react";
import type { Photo } from "@/data/content";
import { sitePath } from "@/data/site";

export function MemberPortrait({ photo, initials, className }: {
  photo?: Photo;
  initials: string;
  className: string;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  return (
    <div className={className}>
      <span aria-hidden="true">{initials}</span>
      {photo && failedSource !== photo.src && (
        <Image
          {...photo}
          src={sitePath(photo.src)}
          alt={photo.alt}
          unoptimized
          ref={image => {
            if (image?.complete && image.naturalWidth === 0) setFailedSource(photo.src);
          }}
          onError={() => setFailedSource(photo.src)}
        />
      )}
    </div>
  );
}
