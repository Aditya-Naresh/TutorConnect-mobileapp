import type { Role } from "./types";

/** Who can see what. Mirrors the web app's route guards and the API's permissions. */
export const MANAGERS: Role[] = ["ADMIN", "SALES", "COORDINATOR"];
export const ACADEMIC_VIEWERS: Role[] = ["ADMIN", "COORDINATOR", "TUTOR", "STUDENT"];
export const PERFORMANCE_VIEWERS: Role[] = ["ADMIN", "COORDINATOR", "TUTOR"];
export const FEE_VIEWERS: Role[] = ["ADMIN", "COORDINATOR", "STUDENT"];
export const FEE_MANAGERS: Role[] = ["ADMIN", "COORDINATOR"];

export const can = (role: Role, allowed: Role[]) => allowed.includes(role);
