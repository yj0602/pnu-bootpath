import type { Metadata } from "next";
import { BasisDialog } from "../../components/basis-dialog";
import { ModeNav, PageHeading } from "../../components/workspace-ui";
import { exampleRecords } from "../../lib/diagnosis";
import { ProgressForm } from "./progress-form";

export const metadata: Metadata = { title: "이수 진단" };

export default async function ProgressPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const mode = (await searchParams).mode === "demo" ? "demo" : "manual";
  return (
    <main id="main" className="page">
      <PageHeading title="이수 진단" actions={<BasisDialog />}><ModeNav route="/progress" mode={mode} /></PageHeading>
      <ProgressForm key={mode} mode={mode} initialRecords={mode === "demo" ? [...exampleRecords] : []} />
    </main>
  );
}
