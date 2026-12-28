import type { Metadata } from "next";
import { BasisDialog } from "../../components/basis-dialog";
import { ModeNav, PageHeading } from "../../components/workspace-ui";
import { exampleRecords } from "../../lib/diagnosis";
import { goalFromQuery } from "../../lib/goal";
import { ProgressForm } from "./progress-form";

export const metadata: Metadata = { title: "이수 진단" };

export default async function ProgressPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[]; track?: string | string[]; stage?: string | string[] }>;
}) {
  const params = await searchParams;
  const mode = params.mode === "demo" ? "demo" : "manual";
  const requestedGoal = goalFromQuery(params);
  return (
    <main id="main" className="page">
      <PageHeading title="이수 진단" actions={<BasisDialog />}><ModeNav route="/progress" mode={mode} /></PageHeading>
      <ProgressForm
        key={`${mode}-${requestedGoal?.track}-${requestedGoal?.stage}`}
        mode={mode}
        requestedGoal={requestedGoal}
        initialRecords={mode === "demo" ? [...exampleRecords] : []}
      />
    </main>
  );
}
