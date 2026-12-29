"use client";

import { useEffect, useState } from "react";
import { CompletionTitle } from "../components/journey-line";
import { ButtonLink } from "../components/workspace-ui";
import { trackStyle } from "../lib/curriculum";
import { readManualWorkspace, type Workspace } from "../lib/diagnosis-storage";
import { goalName } from "../lib/goal";
import { readRecentRoadmap } from "../lib/roadmap-view";

// The home page looks the same for everyone. A record from an earlier visit is only offered here.
export function SavedRecord() {
  const [saved, setSaved] = useState<(Workspace & { hasRoadmap: boolean }) | null>(null);

  useEffect(() => {
    let active = true;
    readManualWorkspace().then(({ goal, records }) => {
      if (active && records.length) setSaved({ goal, records, hasRoadmap: readRecentRoadmap(records, goal) !== null });
    }).catch(() => {
      // The diagnosis page reports a storage problem. Starting from here still works.
    });
    return () => { active = false; };
  }, []);

  if (!saved) return null;
  return (
    <section className="saved-record" aria-label="저장된 기록" style={trackStyle(saved.goal.track)}>
      <div>
        <small>이 브라우저에 저장된 기록</small>
        <strong>{goalName(saved.goal)}</strong>
        <span><CompletionTitle goal={saved.goal} records={saved.records} /></span>
      </div>
      <div className="saved-actions">
        <ButtonLink href="/progress">이어서 보기</ButtonLink>
        {saved.hasRoadmap && <ButtonLink href="/roadmap">로드맵 열기</ButtonLink>}
      </div>
    </section>
  );
}
