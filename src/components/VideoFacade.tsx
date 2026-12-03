"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * A still photo that becomes the YouTube player only when tapped,
 * so the page doesn't load YouTube's scripts for people who never press play.
 */
export function VideoFacade({ id, title, cover, coverW, coverH }: { id: string; title: string; cover: string; coverW: number; coverH: number }) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-[10px] bg-black">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className="btn-press group relative block aspect-video w-full overflow-hidden rounded-[10px] bg-teal-950 text-left"
      aria-label={`${title}: Video ચલાવો`}
    >
      <Image src={cover} alt="" width={coverW} height={coverH} sizes="(min-width: 1024px) 460px, 100vw" className="h-full w-full object-cover" />
      <span className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-teal-950/85 px-4 py-3 text-white">
        {/* A plain play triangle: it tells people this is a video. */}
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-white">
          <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />
        </svg>
        <span className="text-[15px] font-medium">{title}</span>
      </span>
    </button>
  );
}
