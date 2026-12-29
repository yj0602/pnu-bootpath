import Link from "next/link";
import type { CSSProperties } from "react";
import { stages } from "../lib/completion-models";
import { trackIds, tracks } from "../lib/curriculum";
import { trackStages } from "../lib/goal";

export function TrackList() {
  return (
    <ul className="track-list">{trackIds.map((id) => (
      <li key={id} style={{ "--line": tracks[id].color } as CSSProperties}>
        <span className="track-line" aria-hidden="true" />
        <strong>{tracks[id].name}<small>{trackStages(id).map((stage) => stages[stage]).join(" · ")}</small></strong>
        <Link className="text-link" href={`/progress?track=${id}`} aria-label={`${tracks[id].name} 진단하기`}>진단하기</Link>
      </li>
    ))}</ul>
  );
}
