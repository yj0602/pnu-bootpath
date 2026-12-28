"use client";

import { stages } from "../lib/completion-models";
import { trackIds, tracks, type TrackId } from "../lib/curriculum";
import type { CourseRecord } from "../lib/diagnosis";
import { changeGoal, trackStages, type Goal } from "../lib/goal";
import { Term } from "./term";
import { TrackCompare } from "./track-compare";
import { Segmented } from "./workspace-ui";

export function GoalPicker({ goal, records, onChange }: { goal: Goal; records: readonly CourseRecord[]; onChange: (goal: Goal) => void }) {
  return (
    <div className="goal-picker" role="group" aria-label="목표 트랙과 단계">
      <span className="track-select">
        <span className="line-mark" aria-hidden="true" />
        <select className="control" aria-label="트랙" value={goal.track} onChange={(event) => onChange(changeGoal(goal, { track: event.currentTarget.value as TrackId }))}>
          {trackIds.map((id) => <option key={id} value={id}>{tracks[id].name}</option>)}
        </select>
      </span>
      <Segmented
        legend="목표 단계"
        name="goal-stage"
        value={goal.stage}
        options={trackStages(goal.track).map((stage) => ({ value: stage, label: stages[stage] }))}
        onChange={(stage) => onChange(changeGoal(goal, { stage }))}
      />
      <TrackCompare goal={goal} records={records} onChange={onChange} />
      <span className="small muted">{tracks[goal.track].audience} 대상 · <Term id="stage">단계 설명</Term></span>
    </div>
  );
}
