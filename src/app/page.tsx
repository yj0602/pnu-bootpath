import { exampleRecords } from "../lib/diagnosis";
import { generateRoadmap } from "../lib/roadmap";
import { initialPlanningWindow } from "../lib/roadmap-view";
import { HomeWorkspace } from "./home-workspace";

export default function HomePage() {
  const preview = generateRoadmap({
    mode: "demo",
    records: [...exampleRecords],
    ...initialPlanningWindow,
  });
  return <HomeWorkspace examplePlan={preview.status === "found" ? preview.candidates[0] : null} />;
}
