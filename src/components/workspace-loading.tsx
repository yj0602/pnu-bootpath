import { TermBoardSkeleton } from "./term-board";
import { PageHeading, SkeletonRows } from "./workspace-ui";

export function WorkspaceLoading({ title, board = false }: { title: string; board?: boolean }) {
  return (
    <main id="main" className="workspace" aria-busy="true">
      <PageHeading title={title} />
      <p role="status" className="sr-only">{title} 화면 불러오는 중</p>
      <div className="workspace-grid">
        <div className="workspace-primary">{board ? <TermBoardSkeleton route /> : <SkeletonRows count={5} />}</div>
        <div className="inspector"><SkeletonRows /></div>
      </div>
    </main>
  );
}
