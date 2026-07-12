import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = credentialsSchema.extend({
  displayName: z.string().min(2, "Name must be at least 2 characters"),
});

export type Credentials = z.infer<typeof credentialsSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
