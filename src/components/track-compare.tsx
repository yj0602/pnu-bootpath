"use client";

import { useRef, type CSSProperties } from "react";
import { stageIds, stages } from "../lib/completion-models";
import { tracks } from "../lib/curriculum";
import type { CourseRecord } from "../lib/diagnosis";
import type { Goal } from "../lib/goal";
import { compareTracks } from "../lib/journey";
import { Button, Icon } from "./workspace-ui";

// Every track and stage calculated from the same records. Choosing a cell makes it the goal.
export function TrackCompare({ goal, records, onChange }: { goal: Goal; records: readonly CourseRecord[]; onChange: (goal: Goal) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button onClick={() => dialog.current?.showModal()}>트랙 비교</Button>
      <dialog
        ref={dialog}
        className="sheet sheet--wide"
        aria-labelledby="compare-title"
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      >
        <div className="sheet-body">
          <div className="sheet-head">
            <h2 id="compare-title">트랙별 남은 과목</h2>
            <Button variant="icon" aria-label="트랙 비교 닫기" onClick={() => dialog.current?.close()}><Icon name="close" /></Button>
          </div>
          <p className="muted">완료한 과목만 반영했습니다. {stages[goal.stage]}에서 남은 과목이 적은 순서이며, 칸을 누르면 목표가 바뀝니다.</p>
          <table className="compare">
            <thead><tr><th scope="col">트랙</th>{stageIds.map((stage) => <th key={stage} scope="col">{stages[stage]}</th>)}</tr></thead>
            <tbody>{compareTracks(records, goal.stage).map(({ track, remaining }) => (
              <tr key={track} style={{ "--line": tracks[track].color } as CSSProperties}>
                <th scope="row"><span className="line-mark" aria-hidden="true" /><span>{tracks[track].name}<small>{tracks[track].audience}</small></span></th>
                {stageIds.map((stage) => {
                  const count = remaining[stage];
                  if (count === undefined) return <td key={stage} className="muted"><span aria-hidden="true">–</span><span className="sr-only">운영하지 않음</span></td>;
                  const label = count === null ? "연도 미달" : count ? `${count}과목` : "충족";
                  return (
                    <td key={stage}>
                      <button
                        type="button"
                        aria-label={`${tracks[track].name} ${stages[stage]} ${label}${count ? " 남음" : ""}`}
                        aria-pressed={goal.track === track && goal.stage === stage}
                        data-met={count === 0}
                        onClick={() => { dialog.current?.close(); onChange({ track, stage }); }}
                      >{label}</button>
                    </td>
                  );
                })}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </dialog>
    </>
  );
}
