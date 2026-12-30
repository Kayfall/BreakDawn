import { BookOpen, MapPin, UserRound } from "lucide-react";
import type { Item } from "./catalog";

export const indexes = {
  Profile: {
    title: "People",
    heading: "Person profile",
    icon: UserRound,
    style: "person",
  },
  Definition: {
    title: "Terms",
    heading: "Term definition",
    icon: BookOpen,
    style: "term",
  },
  Location: {
    title: "Locations",
    heading: "Location",
    icon: MapPin,
    style: "location",
  },
};

export default function IndexLinks({ current }: { current?: Item["mode"] }) {
  return (
    <nav aria-label="Study directories" className="index-links">
      {(Object.keys(indexes) as Item["mode"][])
        .filter((mode) => mode !== current)
        .map((mode) => {
          const { title, icon: Icon, style } = indexes[mode];
          return (
            <a key={mode} href={"/" + title.toLowerCase()} className={style}>
              <Icon size={17} aria-hidden />
              {title}
            </a>
          );
        })}
    </nav>
  );
}
