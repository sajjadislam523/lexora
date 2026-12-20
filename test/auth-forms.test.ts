import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import { SignInForm } from "@/features/auth/sign-in-form";
import { SignUpForm } from "@/features/auth/sign-up-form";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));

const forms = [
  ["sign in", () => createElement(SignInForm, { next: "/home" })],
  ["sign up", () => createElement(SignUpForm, { next: "/home" })],
  ["forgot password", () => createElement(ForgotPasswordForm)],
  ["reset password", () => createElement(ResetPasswordForm)],
] as const;

/**
 * The page as the server sends it, before React has taken over. A form the browser sends by itself
 * then would put the email and password in the address, its history and the server's logs.
 */
describe.each(forms)("the %s form before the page is ready", (_, form) => {
  const html = renderToString(form());

  it("would be sent in the request body, never in the address", () => {
    const tags = html.match(/<form[^>]*>/g) ?? [];
    expect(tags).toHaveLength(1);
    expect(tags[0]).toMatch(/ method="post"/);
  });

  it("can't be sent yet, by a click or the Enter key", () => {
    const submit = html.match(/<button[^>]*type="submit"[^>]*>/g) ?? [];
    expect(submit).toHaveLength(1);
    expect(submit[0]).toMatch(/ disabled=""/);
  });

  it("has no other button that the Enter key could press", () => {
    const buttons = html.match(/<button[^>]*>/g) ?? [];
    expect(buttons.filter((tag) => !/type="(submit|button)"/.test(tag))).toEqual([]);
  });
});
