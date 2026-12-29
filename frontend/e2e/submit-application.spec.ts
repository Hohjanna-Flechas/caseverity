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

test("shows a conflict error when submitting a duplicate application", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date());

  await page.goto("/");

  const submitButton = page.getByRole("button", {
    name: "Submit synthetic application",
  });

  async function submitApplication() {
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          new URL(response.url()).pathname === "/applications",
      ),
      submitButton.click(),
    ]);

    return response;
  }

  // First submission
  const firstResponse = await submitApplication();

  expect(firstResponse.status()).toBe(200);

  const firstResult = await firstResponse.json();

  await expect(
    page.getByText("Ready for review"),
  ).toBeVisible();

  // Duplicate submission
  const duplicateResponse = await submitApplication();

  expect(duplicateResponse.status()).toBe(409);

  expect(
    duplicateResponse.request().postDataJSON().application_id,
  ).toBe(firstResult.application_id);

  // Validate error feedback
  const errorAlert = page.getByRole("alert");

  await expect(errorAlert).toBeVisible();

  await expect(errorAlert).toHaveText(
    `409: application ${firstResult.application_id} already exists`,
  );

  // Validate UI recovery
  await expect(submitButton).toBeEnabled();
});
