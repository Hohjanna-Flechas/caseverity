import { expect, test, type Page, type Route } from "@playwright/test";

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

test("resubmits the identical payload and keeps the confirmed case", async ({
  page,
}) => {
  await page.goto("/");

  const submitButton = page.getByRole("button", {
    name: "Submit synthetic application",
  });
  const resubmitButton = page.getByRole("button", {
    name: "Resubmit this application",
  });
  const notice = page.getByRole("status", { name: "Resubmission notice" });

  async function clickAndCapture(button: typeof submitButton) {
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          new URL(response.url()).pathname === "/applications",
      ),
      button.click(),
    ]);

    return response;
  }

  const first = await clickAndCapture(submitButton);
  expect(first.status()).toBe(200);
  const firstResult = await first.json();

  const duplicate = await clickAndCapture(resubmitButton);
  expect(duplicate.status()).toBe(409);
  expect(duplicate.request().postData()).toBe(first.request().postData());

  await expect(notice).toContainText("previously confirmed snapshot");
  await expect(notice).toContainText("has not been rechecked");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator(".case-card")).toContainText(
    firstResult.review_case.case_id,
  );

  const fresh = await clickAndCapture(submitButton);
  expect(fresh.status()).toBe(200);
  expect(fresh.request().postDataJSON().application_id).not.toBe(
    firstResult.application_id,
  );
  const freshResult = await fresh.json();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article").getByRole("heading")).toHaveText(
    freshResult.review_case.case_id,
  );
  await expect(notice).toBeEmpty();
});

test.describe("resubmission with mocked API responses", () => {
  type Reply = (route: Route) => Promise<void>;

  const headers = { "access-control-allow-origin": "*" };

  function succeed({
    status = "ready_for_review",
    riskLevel = "medium",
    casePrefix = "CASE",
    returnedId = "",
  } = {}): Reply {
    return (route) => {
      const { application_id } = route.request().postDataJSON();
      const timestamp = new Date().toISOString();

      return route.fulfill({
        headers,
        json: {
          application_id: returnedId || application_id,
          risk_assessment: {
            risk_score: 0.64,
            risk_level: riskLevel,
            risk_factors: [],
            assessment_source: "mock",
            assessed_at: timestamp,
          },
          review_case: {
            case_id: `${casePrefix}-${returnedId || application_id}`,
            status,
            created_at: timestamp,
            updated_at: timestamp,
          },
        },
      });
    };
  }

  function fail(status: number, detail: unknown): Reply {
    return (route) => route.fulfill({ status, headers, json: { detail } });
  }

  const offline: Reply = (route) => route.abort("failed");

  async function open(page: Page, replies: Reply[]) {
    await page.route("**/applications", async (route) => {
      const reply = replies.shift();

      if (!reply) {
        throw new Error("Unexpected extra request");
      }

      await reply(route);
    });
    await page.goto("/");
  }

  const submit = (page: Page) =>
    page.getByRole("button", { name: "Submit synthetic application" }).click();
  const resubmit = (page: Page) =>
    page.getByRole("button", { name: "Resubmit this application" }).click();
  const noticeOf = (page: Page) =>
    page.getByRole("status", { name: "Resubmission notice" });
  const card = (page: Page) => page.locator(".case-card");

  const failures = [
    {
      name: "network failure",
      reply: offline,
      message: "Unable to connect to CaseVerity API.",
    },
    {
      name: "validation error",
      reply: fail(422, [{ msg: "invalid" }]),
      message: "422: Request failed with status 422",
    },
    {
      name: "server error",
      reply: fail(500, "Internal error"),
      message: "500: Internal error",
    },
  ];

  for (const failure of failures) {
    test(`keeps the case without a duplicate notice on ${failure.name}`, async ({
      page,
    }) => {
      await open(page, [succeed(), failure.reply]);
      await submit(page);
      const original = await card(page).innerText();

      await resubmit(page);

      await expect(page.getByRole("alert")).toHaveText(failure.message);
      await expect(noticeOf(page)).toBeEmpty();
      await expect(card(page)).toHaveText(original, { useInnerText: true });
      await expect(page.getByText("API connection verified")).toHaveCount(0);
    });
  }

  const invalidConfirmations: { name: string; reply: Reply }[] = [
    {
      name: "an unrelated application ID",
      reply: succeed({ returnedId: "APP-OTHER", casePrefix: "UNRELATED" }),
    },
    {
      name: "missing case details",
      reply: (route) =>
        route.fulfill({
          headers,
          json: { application_id: route.request().postDataJSON().application_id },
        }),
    },
  ];

  for (const { name, reply } of invalidConfirmations) {
    test(`rejects a 200 response with ${name}`, async ({ page }) => {
      await open(page, [reply]);
      await submit(page);

      await expect(page.getByRole("alert")).toContainText(
        "Could not verify the submission",
      );
      await expect(card(page)).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Resubmit this application" }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Submit synthetic application" }),
      ).toBeEnabled();
    });
  }

  test("claims no confirmed case when the first submission conflicts", async ({
    page,
  }) => {
    await open(page, [fail(409, "application already exists")]);
    await submit(page);

    await expect(page.getByRole("alert")).toHaveText(
      "409: application already exists",
    );
    await expect(card(page)).toHaveCount(0);
    await expect(noticeOf(page)).toBeEmpty();
    await expect(
      page.getByRole("button", { name: "Resubmit this application" }),
    ).toHaveCount(0);
  });

  test("offers no resubmission for an unfinished case", async ({ page }) => {
    await open(page, [succeed({ status: "assessing" })]);
    await submit(page);

    await expect(card(page)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Resubmit this application" }),
    ).toHaveCount(0);
  });

  test("clears the old case and notice when a new submission fails", async ({
    page,
  }) => {
    await open(page, [
      succeed(),
      fail(409, "duplicate"),
      fail(500, "Internal error"),
    ]);
    await submit(page);
    await resubmit(page);
    await expect(noticeOf(page)).toContainText("Already submitted");

    await submit(page);

    await expect(page.getByRole("alert")).toHaveText("500: Internal error");
    await expect(card(page)).toHaveCount(0);
    await expect(noticeOf(page)).toBeEmpty();
  });

  test("disables both buttons while a resubmission is pending", async ({
    page,
  }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    await open(page, [
      succeed(),
      async (route) => {
        await held;
        await fail(409, "duplicate")(route);
      },
    ]);
    await submit(page);
    await resubmit(page);

    const submitButton = page.getByRole("button", {
      name: "Submit synthetic application",
    });
    await expect(submitButton).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Resubmitting..." }),
    ).toBeDisabled();

    release();
    await expect(submitButton).toBeEnabled();
  });

  test("keeps the original result and warns on an unexpected 200", async ({
    page,
  }) => {
    await open(page, [
      succeed(),
      succeed({ status: "approved", riskLevel: "high", casePrefix: "OTHER" }),
    ]);
    await submit(page);
    const original = await card(page).innerText();

    await resubmit(page);

    await expect(noticeOf(page)).toContainText("investigation needed");
    await expect(card(page)).toHaveText(original, { useInnerText: true });
  });
});
