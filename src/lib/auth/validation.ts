import { z } from "zod";

export const loginSchema = z.object({
  institutionCode: z.string().trim().toLowerCase().min(2).max(40).regex(/^[a-z0-9-]+$/, "Use letters, numbers and hyphens only"),
  identifier: z.string().trim().toLowerCase().min(3).max(254),
  password: z.string().min(1).max(200),
});

export const passwordSchema = z.object({
  password: z.string().min(10, "Use at least 10 characters").max(128)
    .regex(/[a-z]/, "Add a lowercase letter").regex(/[A-Z]/, "Add an uppercase letter").regex(/[0-9]/, "Add a number"),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
