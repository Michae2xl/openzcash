import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InviteOpenForm } from "@/components/invite-open-form";

function renderForm() {
  const { container } = render(<InviteOpenForm action="/invites/token_1/open" />);
  return container.querySelector("form") as HTMLFormElement;
}

describe("InviteOpenForm", () => {
  it("is a plain form that posts to the invite's own address", () => {
    const form = renderForm();

    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/invites/token_1/open");
    expect(screen.getByRole("button", { name: "Open ballot" })).toHaveAttribute("type", "submit");
  });

  it("lets the first submission through and holds a repeated one", () => {
    const form = renderForm();

    expect(fireEvent.submit(form)).toBe(true);
    expect(screen.getByRole("button")).toBeDisabled();
    expect(form).toHaveAttribute("aria-busy", "true");
    expect(fireEvent.submit(form)).toBe(false);
  });

  it("can be used again when the browser restores the page from its history", () => {
    const form = renderForm();
    fireEvent.submit(form);

    act(() => {
      window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    });

    expect(screen.getByRole("button", { name: "Open ballot" })).toBeEnabled();
    expect(fireEvent.submit(form)).toBe(true);
  });
});
