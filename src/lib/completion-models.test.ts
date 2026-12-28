import { expect, it } from "vitest";
import { evaluateModelCombination, referenceModels } from "./completion-models";

const beginner = { id: "intro", group: "introductoryCourse" } as const;
const intermediate = ["mid1", "mid2", "mid3"].map((id) => ({ id, group: "intermediateCourse" as const }));
const advanced = ["adv1", "adv2", "adv3"].map((id) => ({ id, group: "advancedCourse" as const }));

it("고급형 3의 중급 교과형 묶음에 스프린트 PBL 조건을 적용하지 않는다", () => {
  const courses = [beginner, ...intermediate, { id: "intensive", group: "advancedIntensive" } as const];
  expect(evaluateModelCombination(referenceModels[5], courses)).toEqual({ countsMet: true, pblMet: true });
  expect(evaluateModelCombination(referenceModels[1], intermediate)).toEqual({ countsMet: true, pblMet: false });
});

it("고급형 5는 고급 교과형 PBL만 인정하고 중복 기록을 차단한다", () => {
  const coursework = [...intermediate, ...advanced];
  expect(evaluateModelCombination(referenceModels[7], [{ ...beginner, pbl: "other" }, ...coursework])).toEqual({ countsMet: true, pblMet: false });
  const sprintOnly = coursework.map((course) => course.id === "mid1" ? { ...course, pbl: "aiSprint" as const } : course);
  expect(evaluateModelCombination(referenceModels[7], [beginner, ...sprintOnly]).pblMet).toBe(false);
  const recognized = coursework.map((course) => course.id === "adv1" ? { ...course, pbl: "other" as const } : course);
  expect(evaluateModelCombination(referenceModels[7], [beginner, ...recognized])).toEqual({ countsMet: true, pblMet: true });
  expect(evaluateModelCombination(referenceModels[7], [beginner, ...recognized.slice(0, 5), recognized[4]]).countsMet).toBe(false);
});
