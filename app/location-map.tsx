import Image from "next/image";
import { useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { places, position } from "./map-position";

const offset = (fraction: number, scale: number) =>
  scale < 1
    ? (1 - scale) / 2
    : Math.max(1 - scale, Math.min(0, 0.5 - fraction * scale));

export default function LocationMap({
  name,
  chapter,
}: {
  name: string;
  chapter?: number;
}) {
  const record = places[name];
  const [alternate, choose] = useState(chapter === 21);
  const [zoomed, zoom] = useState(false);
  if (!record) return null;
  if ("note" in record) return <p className="mt-5">{record.note}</p>;
  const place = alternate && record.alternate ? record.alternate : record;
  const { x, y, world } = position(place);
  // Leave room for a complete circle even at the western and southern edges.
  const nearEdge = Math.min(x, 1 - x, y, 1 - y) < 0.085;
  const scale = zoomed ? (world ? 7 : 10) : nearEdge ? 0.88 : 1;
  const left = offset(x, scale),
    top = offset(y, scale);
  const label =
    (place.kind === "area"
      ? "Approximate area · "
      : place.kind === "region"
        ? "Region · "
        : "") + place.label;
  const Icon = zoomed ? ZoomOut : ZoomIn;
  return (
    <figure className="location-map mt-5">
      {record.alternate && (
        <div className="flex gap-2 mb-3">
          {[record, record.alternate].map((option, i) => (
            <button
              key={option.label}
              className="chip"
              aria-pressed={alternate === Boolean(i)}
              onClick={() => choose(Boolean(i))}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      <figcaption className="mb-3 text-sm font-medium">{label}</figcaption>
      <button
        className="map-frame"
        style={{ aspectRatio: world ? "2/1" : "10000/8619" }}
        onClick={() => zoom(!zoomed)}
        aria-label={(zoomed ? "Zoom out of " : "Zoom in on ") + place.label}
      >
        <span
          className="absolute"
          style={{
            width: scale * 100 + "%",
            height: scale * 100 + "%",
            top: top * 100 + "%",
            left: left * 100 + "%",
          }}
        >
          <Image
            src={world ? "/world.svg" : "/iran.jpg"}
            alt={label + " circled in red"}
            fill
            unoptimized={world}
            sizes={zoomed ? "3840px" : "400px"}
          />
        </span>
        <span
          className="map-circle"
          data-kind={place.kind}
          data-world={world || undefined}
          style={{
            left: (x * scale + left) * 100 + "%",
            top: (y * scale + top) * 100 + "%",
          }}
        />
        <span className="absolute bottom-2 right-2 rounded-full bg-white p-2 text-stone-800 shadow">
          <Icon size={17} />
        </span>
      </button>
      <div className="mt-3 text-sm">
        {world ? "Wider map · Natural Earth" : "Iran and neighbouring areas"}
        {place.kind === "area" && (
          <div>
            The circle marks the surrounding area. The exact site is uncertain.
          </div>
        )}
        {place.kind === "region" && (
          <div>The circle marks a representative point within the region.</div>
        )}
      </div>
      <a
        className="inline-block mt-3 text-sm underline"
        href={`https://www.openstreetmap.org/#map=${place.kind === "region" ? 5 : place.kind === "area" ? 9 : 12}/${place.lat}/${place.lon}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Explore on OpenStreetMap ↗
      </a>
    </figure>
  );
}
