import dynamic from "next/dynamic";
export const LocationMap = dynamic(() => import("./location-map"), {
  loading: () => <div role="status">Loading map…</div>,
});
export const TermEntry = dynamic(() => import("./term-entry"), {
  loading: () => <div role="status">Loading definition…</div>,
});
