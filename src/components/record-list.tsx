import { diagnosisCourses, type CourseRecord } from "../lib/diagnosis";
import { Badge } from "./workspace-ui";

const states = {
  completed: { label: "이수 완료", tone: "success" },
  in_progress: { label: "진행 중", tone: "primary" },
  planned: { label: "이수 예정", tone: "info" },
} as const;

export function RecordList({ records, showYear = false }: { records: CourseRecord[]; showYear?: boolean }) {
  return (
    <ul className="record-list">
      {diagnosisCourses.flatMap(({ id, name }) => {
        const record = records.find(({ courseId }) => courseId === id);
        if (!record) return [];
        const { label, tone } = states[record.state];
        return [
          <li key={id}>
            <span><strong>{name}</strong>{showYear && <small>{record.academicYear}학년도</small>}</span>
            <Badge tone={tone}>{label}</Badge>
          </li>,
        ];
      })}
    </ul>
  );
}
