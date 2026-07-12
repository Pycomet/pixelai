export const PLANS = { free: { dailyGenerations: 10 } } as const;

export type PlanId = keyof typeof PLANS;

export function planCap(plan: string | undefined): number {
  return PLANS[(plan as PlanId) ?? "free"]?.dailyGenerations ?? PLANS.free.dailyGenerations;
}
