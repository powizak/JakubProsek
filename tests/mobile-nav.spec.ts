import { expect, test, type Page } from '@playwright/test';

const MOBILE_VIEWPORT = { width: 390, height: 844 };
const DESKTOP_VIEWPORT = { width: 1366, height: 768 };
const SECTIONS = ['hero', 'about', 'services', 'portfolio', 'contact'];

async function openSite(page: Page): Promise<string[]> {
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(`console.error: ${message.text()}`);
    });
    page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#mobile-nav-toggle')).toBeAttached();
    return consoleErrors;
}

async function openMenu(page: Page) {
    const toggle = page.locator('#mobile-nav-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#mobile-nav')).toBeVisible();
}

async function closeMenu(page: Page) {
    const toggle = page.locator('#mobile-nav-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#mobile-nav')).toBeHidden();
}

async function focusToggleByKeyboard(page: Page) {
    for (let i = 0; i < 10; i++) {
        await page.keyboard.press('Tab');
        if (await page.evaluate(() => document.activeElement?.id === 'mobile-nav-toggle')) return;
    }
    throw new Error('Tab never reached #mobile-nav-toggle');
}

async function sectionTop(page: Page, id: string): Promise<number> {
    return page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top);
}

// Chromium quantises scroll offsets to 1/64 px, so a section scrolled to the very
// top ends up at a fractional offset (measured: 0.45 px) instead of a hard 0.
async function expectSectionAtTop(page: Page, id: string) {
    await expect
        .poll(async () => Math.abs(await sectionTop(page, id)), { timeout: 15_000 })
        .toBeLessThanOrEqual(1);
    expect(Math.abs(await sectionTop(page, id))).toBeLessThanOrEqual(1);
}

test.describe('KLI-110 mobile navigation', () => {
    test('mobile: sidebar is hidden and toggle is visible 44x44', async ({ page }) => {
        await openSite(page);
        await page.setViewportSize(MOBILE_VIEWPORT);

        await expect(page.locator('#sidebar-nav')).toHaveCSS('display', 'none');
        await expect(page.locator('#mobile-nav-toggle')).toBeVisible();

        const box = await page.locator('#mobile-nav-toggle').boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThanOrEqual(43.5);
        expect(box!.width).toBeLessThanOrEqual(44.5);
        expect(box!.height).toBeGreaterThanOrEqual(43.5);
        expect(box!.height).toBeLessThanOrEqual(44.5);

        await expect(page.locator('#mobile-nav')).toBeHidden();
    });

    test('mobile: toggle opens the menu with all five sections', async ({ page }) => {
        await openSite(page);
        await page.setViewportSize(MOBILE_VIEWPORT);

        await expect(page.locator('#mobile-nav-toggle')).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator('#mobile-nav-toggle')).toHaveAttribute('aria-controls', 'mobile-nav');

        await openMenu(page);

        const links = page.locator('#mobile-nav a');
        await expect(links).toHaveCount(SECTIONS.length);
        for (const section of SECTIONS) {
            await expect(page.locator(`#mobile-nav a[href="#${section}"]`)).toHaveCount(1);
        }
    });

    test('mobile: clicking a section link scrolls to the section and closes the menu', async ({ page }) => {
        await openSite(page);
        await page.setViewportSize(MOBILE_VIEWPORT);

        await openMenu(page);
        await page.locator('#mobile-nav a[href="#contact"]').click();

        await closeMenu(page);
        await expectSectionAtTop(page, 'contact');
    });

    test('mobile: every section link scrolls to its own section and closes the menu', async ({ page }) => {
        await openSite(page);
        await page.setViewportSize(MOBILE_VIEWPORT);

        for (const section of SECTIONS.filter((s) => s !== 'hero')) {
            await openMenu(page);
            await page.locator(`#mobile-nav a[href="#${section}"]`).click();
            await closeMenu(page);
            await expectSectionAtTop(page, section);
        }
    });

    test('mobile: keyboard flow opens the menu, moves focus and closes it with Esc', async ({ page }) => {
        await openSite(page);
        await page.setViewportSize(MOBILE_VIEWPORT);

        await focusToggleByKeyboard(page);
        await expect(page.locator('#mobile-nav-toggle')).toBeFocused();

        await page.keyboard.press('Enter');
        await expect(page.locator('#mobile-nav-toggle')).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('#mobile-nav')).toBeVisible();

        await page.keyboard.press('Tab');
        const focusedHref = await page.evaluate(() => document.activeElement?.getAttribute('href'));
        const insideMenu = await page.evaluate(() => !!document.activeElement?.closest('#mobile-nav'));
        expect(insideMenu).toBe(true);
        expect(focusedHref).toBe('#hero');

        await page.keyboard.press('Escape');
        await closeMenu(page);
        await expect(page.locator('#mobile-nav-toggle')).toBeFocused();
    });

    test('mobile: focused toggle and menu link show a visible focus outline', async ({ page }) => {
        await openSite(page);
        await page.setViewportSize(MOBILE_VIEWPORT);

        await focusToggleByKeyboard(page);
        const toggleOutline = await page.locator('#mobile-nav-toggle').evaluate((el) => {
            const style = getComputedStyle(el);
            return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
        });
        expect(toggleOutline.style).not.toBe('none');
        expect(toggleOutline.width).toBeGreaterThan(0);

        await page.keyboard.press('Enter');
        await page.keyboard.press('Tab');
        const linkOutline = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            if (!el) return null;
            const style = getComputedStyle(el);
            return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
        });
        expect(linkOutline).not.toBeNull();
        expect(linkOutline!.style).not.toBe('none');
        expect(linkOutline!.width).toBeGreaterThan(0);
    });

    test('breakpoint: toggle is shown at 768 px, sidebar at 769 px', async ({ page }) => {
        await openSite(page);

        await page.setViewportSize({ width: 768, height: 1024 });
        await expect(page.locator('#mobile-nav-toggle')).toBeVisible();
        await expect(page.locator('#sidebar-nav')).toHaveCSS('display', 'none');

        await page.setViewportSize({ width: 769, height: 1024 });
        await expect(page.locator('#mobile-nav-toggle')).toBeHidden();
        await expect(page.locator('#sidebar-nav')).toBeVisible();
    });

    test('footer contains no plain http:// links', async ({ page }) => {
        await openSite(page);

        const insecureLinks = await page.locator('footer a').evaluateAll((links) =>
            links
                .map((link) => (link as HTMLAnchorElement).getAttribute('href') ?? '')
                .filter((href) => href.startsWith('http://')),
        );
        expect(insecureLinks).toEqual([]);
    });

    test('no console errors on mobile and desktop', async ({ page }) => {
        const consoleErrors = await openSite(page);
        await page.setViewportSize(MOBILE_VIEWPORT);
        await openMenu(page);
        await page.locator('#mobile-nav a[href="#services"]').click();
        await closeMenu(page);

        await page.setViewportSize(DESKTOP_VIEWPORT);
        await page.reload({ waitUntil: 'load' });
        await page.waitForTimeout(500);

        expect(consoleErrors).toEqual([]);
    });
});
