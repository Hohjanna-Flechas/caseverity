import { expect, test } from "@playwright/test";

test("submits a synthetic application and shows the review result", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "CaseVerity" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Submit synthetic application" })
    .click();

  await expect(
    page.getByText(/CASE-APP-UI-\d+/),
  ).toBeVisible();

  await expect(page.getByText("Education")).toBeVisible();
  await expect(page.getByText("$6,000")).toBeVisible();
  await expect(page.getByText("Medium")).toBeVisible();
  await expect(page.getByText("Ready for review")).toBeVisible();
});
