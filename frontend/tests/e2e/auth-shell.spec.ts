import {
  expect,
  test,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";

// e2e must not need the internet: abort every request that leaves localhost (Clerk's
// clerk.accounts.dev / clerk.com / protect.clerk.com init traffic included).
const isExternal = (url: URL) =>
  /^https?:$/.test(url.protocol) &&
  !["localhost", "127.0.0.1"].includes(url.hostname);
const blockExternal = (context: BrowserContext) =>
  context.route(isExternal, (route) => route.abort());
// Leaves external requests pending instead, so Clerk stays "loading" for as long as a test looks
// (once aborted requests make Clerk give up, the loading status rightly goes away).
const holdClerk = (page: Page) => page.route(isExternal, () => undefined);

// Covers the default context of every test; a context made with `browser.newContext()` must call blockExternal itself.
test.beforeEach(({ context }) => blockExternal(context));

const routes = [
  {
    path: "/sign-in",
    title: "Log In · PlateMate",
    sheet: "Sheet A-001 · Log In",
    current: "Log In",
  },
  {
    path: "/sign-in/foo",
    title: "Log In · PlateMate",
    sheet: "Sheet A-001 · Log In",
    current: "Log In",
  },
  {
    path: "/sign-up",
    title: "Create Account · PlateMate",
    sheet: "Sheet A-002 · Create account",
    current: "Create account",
  },
  {
    path: "/sign-up/foo",
    title: "Create Account · PlateMate",
    sheet: "Sheet A-002 · Create account",
    current: "Create account",
  },
];

const tab = (page: Page, name: string) =>
  page.locator("nav a:visible", { hasText: new RegExp(`^${name}$`) });

const hydrated = (locator: Locator) =>
  expect
    .poll(() =>
      locator.evaluate((e) =>
        Object.keys(e).some((k) => k.startsWith("__reactFiber$")),
      ),
    )
    .toBe(true);

// Navigates and waits on the app itself: the h1 is shown and React has hydrated (no network-idle
// guess). Both forms are Clerk's, which these tests block, so it waits on a tab link instead (a
// hydrated link makes a click a client-side switch).
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("h1:visible")).toHaveText(
    path.startsWith("/sign-in") ? "Log In" : "Create account",
  );
  const link = tab(page, "Log In");
  await expect(link).toBeVisible();
  await hydrated(link);
}

// The form area of one auth page, by its accessible name (the section labelled by the h1).
const pane = (page: Page, heading: string) =>
  page.getByRole("region", { name: heading, exact: true });

async function expectSettled(page: Page, heading: string) {
  await expect(page.locator(".auth-pane-exit")).toHaveCount(0);
  await expect(page.locator("h1:visible")).toHaveCount(1);
  await expect(page.locator("h1:visible")).toHaveText(heading);
  // every CSS transition and animation (blue plane, pane fades) has finished
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState === "finished" || a.playState === "idle"),
  );
  const dup = await page.evaluate(() => {
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    return ids.filter((x, i) => ids.indexOf(x) !== i);
  });
  expect(dup).toEqual([]);
}

const bluePose = (page: Page) =>
  page.evaluate(
    () =>
      getComputedStyle(document.querySelector(".auth-plane-blue")!).transform,
  );

// Largest horizontal overflow seen on every frame until the switch to `heading` has fully settled.
const maxOverflowWhileSwitching = (page: Page, heading: string) =>
  page.evaluate(
    (heading) =>
      new Promise<number>((resolve) => {
        let max = -Infinity;
        const tick = () => {
          max = Math.max(
            max,
            document.documentElement.scrollWidth - window.innerWidth,
          );
          const shown = [...document.querySelectorAll("h1")].some(
            (h) => h.textContent === heading && h.getClientRects().length > 0,
          );
          const idle = document
            .getAnimations()
            .every((a) => a.playState === "finished" || a.playState === "idle");
          if (shown && !document.querySelector(".auth-pane-exit") && idle)
            resolve(max);
          else requestAnimationFrame(tick);
        };
        tick();
      }),
    heading,
  );

type Shadow = { color: string; spread: number };
// Parses computed box-shadow layers such as "rgb(43, 63, 140) 0px 0px 0px 5px, rgba(0, 0, 0, 0) 0px 0px 0px 0px".
const shadowLayers = (boxShadow: string): Shadow[] =>
  [
    ...boxShadow.matchAll(
      /(rgba?\([^)]*\))\s+-?[\d.]+px\s+-?[\d.]+px\s+[\d.]+px\s+(-?[\d.]+)px/g,
    ),
  ].map((m) => ({
    color: m[1],
    spread: Number(m[2]),
  }));

test.describe("server HTML without JS", () => {
  for (const r of routes) {
    test(`${r.path} is rendered on the server`, async ({ request }) => {
      const html = await (await request.get(r.path)).text();
      expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(html).toContain(`<title>${r.title}</title>`);
      expect(html).toContain(r.sheet);
      // Clerk's form arrives on the client (research R9), so the server sends a loading status
      expect(html).toMatch(/role="status"/);
      // and none of the old static placeholder form
      expect(html).not.toMatch(/<input[^>]*type="(email|password)"/);
      expect(html).not.toContain("Continue with Google");
      expect(html).not.toContain("Forgot your password?");
      const current =
        html.match(/<a[^>]*aria-current="page"[^>]*>([^<]*)</g) ?? [];
      expect(current).toHaveLength(1);
      expect(current[0]).toContain(`>${r.current}<`);
    });
  }
});

test.describe("switching", () => {
  test("tab, back, forward and rapid toggling settle cleanly", async ({
    page,
  }) => {
    await open(page, "/sign-in");
    await expectSettled(page, "Log In");
    const signInPose = await bluePose(page);

    await tab(page, "Create account").click();
    await expect(page).toHaveURL(/\/sign-up$/);
    await expectSettled(page, "Create account");
    const signUpPose = await bluePose(page);
    expect(signUpPose).not.toBe(signInPose);

    await page.goBack();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expectSettled(page, "Log In");
    expect(await bluePose(page)).toBe(signInPose);

    await page.goForward();
    await expect(page).toHaveURL(/\/sign-up$/);
    await expectSettled(page, "Create account");
    expect(await bluePose(page)).toBe(signUpPose);

    for (let i = 0; i < 4; i++) {
      await tab(page, "Log In").click();
      await page.waitForTimeout(80); // deliberate pacing: clicks land while the previous switch is still animating
      await tab(page, "Create account").click();
      await page.waitForTimeout(80);
    }
    await tab(page, "Log In").click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expectSettled(page, "Log In");
    expect(await bluePose(page)).toBe(signInPose);
  });

  test("mid-transition the leaving pane is inert and fading", async ({
    page,
  }) => {
    await open(page, "/sign-in");
    await tab(page, "Create account").click();
    // wait until the old pane is really fading, not for a fixed time
    await page.waitForFunction(() => {
      const p = document.querySelector(".auth-pane-exit");
      return !!p && Number(getComputedStyle(p).opacity) < 1;
    });
    const leaving = await page.evaluate(() =>
      [...document.querySelectorAll(".auth-pane-exit")]
        .filter((p) => p.getClientRects().length > 0)
        .map((p) => ({
          inert: p.hasAttribute("inert"),
          opacity: Number(getComputedStyle(p).opacity),
          heading: p.querySelector("h1")?.textContent,
          animating: p.getAnimations().length > 0,
        })),
    );
    expect(leaving).toHaveLength(1);
    expect(leaving[0].inert).toBe(true);
    expect(leaving[0].heading).toBe("Log In");
    expect(leaving[0].animating).toBe(true);
    expect(leaving[0].opacity).toBeLessThan(1);
    expect(leaving[0].opacity).toBeGreaterThan(0);
    // exactly one h1 is exposed (not inert, not hidden) while the old pane fades
    await expect(page.locator("h1:visible:not([inert] h1)")).toHaveCount(1);
  });

  test("a hard load of /sign-up starts in the sign-up pose", async ({
    page,
    browser,
  }) => {
    await open(page, "/sign-in");
    await tab(page, "Create account").click();
    await expect(page).toHaveURL(/\/sign-up$/);
    await expectSettled(page, "Create account");
    const switched = await bluePose(page);
    const context = await browser.newContext();
    await blockExternal(context);
    const fresh = await context.newPage();
    await open(fresh, "/sign-up");
    expect(await bluePose(fresh)).toBe(switched);
    expect(
      await fresh.evaluate(
        () => document.querySelectorAll(".auth-pane-exit").length,
      ),
    ).toBe(0);
    await context.close();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("switch is instant: no leaving pane, no transition", async ({
    page,
  }) => {
    await open(page, "/sign-in");
    const before = await bluePose(page);
    // record whether a leaving pane ever appears, even for a single frame
    await page.evaluate(() => {
      const w = window as unknown as { sawExit: boolean };
      w.sawExit = false;
      new MutationObserver(() => {
        if (document.querySelector(".auth-pane-exit")) w.sawExit = true;
      }).observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
      });
    });
    await tab(page, "Create account").click();
    await expect(page).toHaveURL(/\/sign-up$/);
    await expect(page.locator("h1:visible")).toHaveText("Create account");
    await expect(page.locator(".auth-pane-exit")).toHaveCount(0);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    expect(
      await page.evaluate(
        () => (window as unknown as { sawExit: boolean }).sawExit,
      ),
    ).toBe(false);
    const info = await page.evaluate(() => ({
      pose: getComputedStyle(document.querySelector(".auth-plane-blue")!)
        .transform,
      transition: getComputedStyle(document.querySelector(".auth-plane-blue")!)
        .transitionDuration,
      enter: [...document.querySelectorAll(".auth-pane-enter")].map(
        (p) => getComputedStyle(p).animationName,
      ),
    }));
    expect(info.pose).not.toBe(before);
    expect(info.transition).toBe("0s");
    expect(info.enter.every((n) => n === "none")).toBe(true);
    await expectSettled(page, "Create account");
  });
});

test.describe("375px", () => {
  test.use({ viewport: { width: 375, height: 700 } });
  test("no horizontal scroll on either route, before and after switching", async ({
    page,
  }) => {
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
    for (const [start, other] of [
      ["/sign-in", "Create account"],
      ["/sign-up", "Log In"],
    ]) {
      await open(page, start);
      expect(await overflow()).toBeLessThanOrEqual(0);
      await tab(page, other).click();
      expect(await maxOverflowWhileSwitching(page, other)).toBeLessThanOrEqual(
        0,
      );
      expect(await overflow()).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("while Clerk loads", () => {
  for (const [path, heading] of [
    ["/sign-in", "Log In"],
    ["/sign-in/foo", "Log In"],
    ["/sign-up", "Create account"],
  ]) {
    test(`${path} shows a loading status and no placeholder controls`, async ({
      page,
    }) => {
      await holdClerk(page);
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await hydrated(tab(page, "Log In"));
      const form = pane(page, heading);
      await expect(form.getByRole("status")).toBeVisible();
      await expect(form.getByRole("status")).toHaveText(/loading/i);
      await expect(form.locator("form, input, button")).toHaveCount(0);
    });
  }

  test("switching to Log In shows its loading status", async ({ page }) => {
    await holdClerk(page);
    await page.goto("/sign-up", { waitUntil: "domcontentloaded" });
    await hydrated(tab(page, "Log In"));
    await tab(page, "Log In").click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expectSettled(page, "Log In");
    await expect(pane(page, "Log In").getByRole("status")).toBeVisible();
  });

  // Clerk draws the new form a few frames after a switch. Clerk is held here, so a tall block
  // stands in for the old form, and an empty .cl-card for the arrival of the new one.
  test("a switch keeps the card's height until the new form arrives, and starts at its top", async ({
    page,
  }) => {
    await holdClerk(page);
    await page.goto("/sign-in", { waitUntil: "domcontentloaded" });
    await hydrated(tab(page, "Log In"));
    const sheet = page.locator("main");
    const contentHeight = () => sheet.evaluate((e) => e.scrollHeight);
    await pane(page, "Log In").evaluate((section) => {
      const block = document.createElement("div");
      block.style.height = "600px";
      section.append(block);
      section.closest("main")!.scrollTop = 10_000;
    });
    const before = await contentHeight();
    // dispatched, because click() would first scroll the tab into view
    await tab(page, "Create account").dispatchEvent("click");
    await expect(page).toHaveURL(/\/sign-up$/);
    await expectSettled(page, "Create account");
    expect(await contentHeight()).toBeGreaterThanOrEqual(before - 1);
    expect(await sheet.evaluate((e) => e.scrollTop)).toBe(0);
    await pane(page, "Create account").evaluate((section) => {
      const card = document.createElement("div");
      card.className = "cl-card";
      section.append(card);
    });
    await expect.poll(contentHeight).toBeLessThan(before - 400);
  });

  // sign-up's translated sheet differs by design, so everything is measured relative to the sheet
  test("sign-in is laid out on the sheet like sign-up", async ({ page }) => {
    await holdClerk(page);
    const layout = async (path: string, heading: string) => {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await hydrated(tab(page, "Log In"));
      const form = pane(page, heading);
      await expect(form.getByRole("status")).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const sheet = (await page.locator("main").boundingBox())!;
      const within = async (locator: Locator) => {
        const box = (await locator.boundingBox())!;
        return {
          x: Math.round(box.x - sheet.x),
          y: Math.round(box.y - sheet.y),
          width: Math.round(box.width),
          height: Math.round(box.height),
        };
      };
      return {
        sheet: {
          width: Math.round(sheet.width),
          height: Math.round(sheet.height),
        },
        heading: await within(form.locator("h1")),
        status: await within(form.getByRole("status")),
      };
    };
    expect(await layout("/sign-in", "Log In")).toEqual(
      await layout("/sign-up", "Create account"),
    );
  });
});

test.describe("keyboard and pointer", () => {
  for (const path of ["/sign-in", "/sign-up"]) {
    test(`${path}: both tab links show a 3px blue ring when focused, active or not`, async ({
      page,
    }) => {
      await open(page, path);
      const stops: { name: string; current: boolean; layers: Shadow[] }[] = [];
      for (let i = 0; i < 2; i++) {
        await page.keyboard.press("Tab");
        const info = await page.evaluate(async () => {
          await Promise.all(
            document
              .getAnimations()
              .map((a) => a.finished.catch(() => undefined)),
          );
          const e = document.activeElement as HTMLElement;
          return {
            name: (e.textContent ?? "").trim(),
            current: e.getAttribute("aria-current") === "page",
            focusVisible: e.matches(":focus-visible"),
            boxShadow: getComputedStyle(e).boxShadow,
          };
        });
        expect(info.focusVisible).toBe(true);
        stops.push({
          name: info.name,
          current: info.current,
          layers: shadowLayers(info.boxShadow),
        });
      }
      expect(stops.map((s) => s.name)).toEqual(["Log In", "Create account"]);
      expect(stops.filter((s) => s.current)).toHaveLength(1); // one active, one inactive
      for (const stop of stops) {
        // --ring is #2b3f8c; a 2px page-background offset layer sits under it, so a 3px ring has spread 5px
        const ring = stop.layers.find((l) => l.color === "rgb(43, 63, 140)");
        const gap = stop.layers.find((l) => l.color === "rgb(250, 250, 248)");
        expect(
          ring,
          `${stop.name} (${stop.current ? "active" : "inactive"}) has a blue ring layer`,
        ).toBeDefined();
        expect(gap, `${stop.name} has the offset layer`).toBeDefined();
        expect(gap!.spread, `${stop.name} ring offset`).toBe(2);
        expect(ring!.spread - gap!.spread, `${stop.name} ring width`).toBe(3);
      }
    });
  }

  // provisional: no button is reachable signed out (Clerk's are blocked offline), so this probes the
  // app-wide style with plain buttons, which is what Clerk renders.
  test("enabled buttons show a pointer on hover, disabled ones do not", async ({
    page,
  }) => {
    await open(page, "/sign-in");
    await page.evaluate(() => {
      for (const [id, top, disabled] of [
        ["probe-enabled", 0, false],
        ["probe-disabled", 40, true],
      ] as const) {
        const button = document.createElement("button");
        button.id = id;
        button.textContent = id;
        button.disabled = disabled;
        button.style.cssText = `position:fixed;left:0;top:${top}px;z-index:999`;
        document.body.append(button);
      }
    });
    const enabled = page.locator("#probe-enabled");
    await enabled.hover();
    await expect(enabled).toHaveCSS("cursor", "pointer");
    const disabled = page.locator("#probe-disabled");
    await disabled.hover({ force: true });
    await expect(disabled).not.toHaveCSS("cursor", "pointer");
  });
});

// Clerk is blocked here, so a stand-in form with Clerk's password row exercises our own code.
test("sign-up adds the rules and a confirm field, and blocks a mismatch", async ({
  page,
}) => {
  await open(page, "/sign-up");
  await hydrated(tab(page, "Log In"));
  await page.evaluate(() => {
    const form = document.createElement("form");
    form.innerHTML =
      '<input name="firstName" aria-label="First name"><div class="cl-formFieldRow__password" aria-hidden="true"><input name="password" type="password" aria-label="Password" tabindex="-1"></div><button>Continue</button>';
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      form.dataset.submits = String(Number(form.dataset.submits ?? 0) + 1);
    });
    document.querySelector("section[aria-labelledby]")?.append(form);
  });
  const name = page.getByLabel("First name");
  await name.pressSequentially("juan dela-cruz");
  await expect(name).toHaveValue("Juan Dela-Cruz");
  const form = page.locator("form:has(.cl-formFieldRow__password)");
  const confirm = page.getByLabel("Confirm password");
  const rules = page.getByRole("list", { name: "Password requirements" });
  const password = page.getByLabel("Password", { exact: true });
  // Clerk hides its password row; we put it back in the tab order and the accessibility tree
  await expect(form.locator(".cl-formFieldRow__password")).not.toHaveAttribute(
    "aria-hidden",
  );
  await expect(password).not.toHaveAttribute("tabindex");
  await password.fill("abcdefg");
  await expect(rules.getByText(", not met")).toHaveCount(4); // only lowercase is met
  await password.fill("Abcdef1!");
  await expect(rules.getByText(", met")).toHaveCount(5);

  await confirm.fill("Abcdef1?");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();
  await expect(confirm).toBeFocused();
  await expect(form).not.toHaveAttribute("data-submits");

  await confirm.fill("Abcdef1!");
  await confirm.press("Enter");
  await expect(form).toHaveAttribute("data-submits", "1");
});

for (const [width, height] of [
  [1280, 650],
  [375, 667],
] as const) {
  test(`${width}x${height}: a tall card scrolls, the page does not`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, "/sign-up");
    const size = await page.locator("main.auth-sheet").evaluate((sheet) => {
      sheet.querySelector("section")?.append(
        Object.assign(document.createElement("div"), {
          style: "height: 1200px",
        }),
      );
      sheet.scrollTop = sheet.scrollHeight;
      const page = document.documentElement;
      return {
        sheetScrolled: sheet.scrollTop > 0,
        pageOverflow: page.scrollHeight - page.clientHeight,
      };
    });
    expect(size).toEqual({ sheetScrolled: true, pageOverflow: 0 });
  });
}
