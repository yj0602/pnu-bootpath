import { TermBoardSkeleton } from "./term-board";
import { PageHeading, SkeletonRows } from "./workspace-ui";

export function WorkspaceLoading({ title, board = false }: { title: string; board?: boolean }) {
  return (
    <main id="main" className="page" aria-busy="true">
      <PageHeading title={title} />
      <p role="status" className="sr-only">{title} 화면 불러오는 중</p>
      <span className="skeleton-line skeleton-line--head" aria-hidden="true" />
      <div className="loading-body">{board ? <TermBoardSkeleton /> : <SkeletonRows count={5} />}</div>
    </main>
  );
}
