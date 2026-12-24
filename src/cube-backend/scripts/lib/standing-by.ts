import { endOf, type Life } from '@/cube-backend/features/beings';

/** Whether a being stands by its quarry, to go on at their first step: no other course of a revenant takes an hour. */
export const isStandingBy = ({ being, plan: { course } }: Life): boolean =>
  being.state === 'hunting' && endOf(course) - course.starts > 3_600_000;
