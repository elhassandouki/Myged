import { z } from "zod";

export const createSignInSchema = (messages: {
  emailRequired: string;
  emailInvalid: string;
  passwordRequired: string;
}) => z.object({
  email: z
    .string()
    .trim()
    .min(1, messages.emailRequired)
    .email(messages.emailInvalid),
  password: z.string().min(1, messages.passwordRequired),
  keepLoggedIn: z.boolean().optional(),
});

export type SignInFormData = z.infer<ReturnType<typeof createSignInSchema>>;
