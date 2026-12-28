import { useState, type FormEvent } from "react";
import { Button, Notice } from "../../components/workspace-ui";

// Free text only proposes conditions. The preview below the plan has to be applied separately.
export function RequestForm({ disabled, pending, error, onAsk }: { disabled: boolean; pending: boolean; error: string; onAsk: (text: string) => void }) {
  const [text, setText] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim().length >= 2) onAsk(text.trim());
  }

  return (
    <form className="request-form" onSubmit={submit}>
      <label htmlFor="plan-request">문장으로 조건 변경</label>
      <div>
        <input
          id="plan-request"
          className="control"
          value={text}
          maxLength={200}
          minLength={2}
          required
          autoComplete="off"
          placeholder="예: 월요일 오전은 인턴, 학기당 3학점까지"
          aria-describedby="plan-request-note"
          onChange={(event) => setText(event.currentTarget.value)}
        />
        <Button type="submit" disabled={disabled}>{pending ? "해석하는 중" : "AI로 해석"}</Button>
      </div>
      <p id="plan-request-note" className="small muted">문장은 Google Gemini로 전송됩니다. 이름과 학번은 쓰지 마세요.</p>
      {error && <Notice tone="danger" alert>{error}</Notice>}
    </form>
  );
}
