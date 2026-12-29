import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Icon, Segmented } from "../../components/workspace-ui";
import { parseCourseTable, pastedRecords } from "../../lib/course-paste";
import { courses, type TrackId } from "../../lib/curriculum";
import { completionRule, type CourseRecord } from "../../lib/diagnosis";

type Props = { track: TrackId; years: readonly number[]; onAdd: (records: CourseRecord[]) => void };

const states = [{ value: "completed", label: "완료" }, { value: "in_progress", label: "듣는 중" }] as const;

export function PasteCourses(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>수강 내역 붙여넣기</Button>
      {open && <PasteDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function PasteDialog({ track, years, onAdd, onClose }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<(typeof states)[number]["value"]>("completed");
  const [year, setYear] = useState<number>(completionRule.academicYear);
  const { found, ambiguous, others } = parseCourseTable(text, track);
  const added = pastedRecords(found, state, year);
  const unread = [...others, ...found.filter((id) => !added.some(({ courseId }) => courseId === id)).map((id) => courses[id].name)];
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!added.length) return;
    onAdd(added);
    dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      className="sheet sheet--wide"
      aria-labelledby="paste-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
    >
      <form className="sheet-body paste-form" onSubmit={submit}>
        <div className="sheet-head">
          <h2 id="paste-title">수강 내역 붙여넣기</h2>
          <Button variant="icon" aria-label="수강 내역 붙여넣기 닫기" onClick={() => dialog.current?.close()}><Icon name="close" /></Button>
        </div>
        <p id="paste-help">학교 홈페이지의 수강확인 화면에서 표를 복사해 한 학기씩 붙여넣으세요.</p>
        <textarea
          className="control"
          aria-label="수강확인 표"
          aria-describedby="paste-help paste-privacy"
          rows={5}
          value={text}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => setText(event.currentTarget.value)}
        />
        <p id="paste-privacy" className="small muted">붙여넣은 내용은 외부로 보내거나 저장하지 않습니다. 반영한 과목만 이 브라우저에 저장합니다.</p>
        <div className="paste-options">
          <Segmented legend="수강 상태" name="paste-state" value={state} options={states} onChange={setState} />
          {state === "completed" && (
            <select className="control numbers" aria-label="수강 학년도" value={year} onChange={(event) => setYear(Number(event.currentTarget.value))}>
              {years.map((value) => <option key={value} value={value}>{value}년</option>)}
            </select>
          )}
        </div>
        <div className="paste-result" role="status">
          {added.length > 0 && <p>인정 과목: <strong>{added.map(({ courseId }) => courses[courseId].name).join(", ")}</strong></p>}
          {ambiguous.length > 0 && <p>학과에 따라 달라 직접 골라야 하는 과목: {ambiguous.join(", ")}</p>}
          {unread.length > 0 && <p className="muted">반영하지 않는 과목: {unread.join(", ")}</p>}
          {text.trim() !== "" && !added.length && !ambiguous.length && <p>{unread.length ? "부트캠프 인정 과목이 없습니다." : "과목을 찾지 못했습니다. 교과목번호가 포함되도록 표를 복사하세요."}</p>}
        </div>
        <Button variant="primary" type="submit" disabled={!added.length}>{added.length ? `${added.length}과목 반영` : "반영"}</Button>
      </form>
    </dialog>
  );
}
