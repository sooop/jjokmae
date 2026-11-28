import { test, expect } from './helpers.ts';
import { GENERATED as G } from './fixtures/paths.ts';

// PWA 는 static 빌드(http 출처)에서만 켜진다. single(file://)에는 manifest 도 서비스 워커도 없다.
test.describe('PWA', () => {
  test('manifest 가 설치 조건을 갖춘다', async ({ app, page }, info) => {
    test.skip(info.project.name !== 'static', 'static 전용');
    await app.goto();
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    const res = await page.request.get(new URL(href!, page.url()).href);
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m).toMatchObject({ name: '쪽매', display: 'standalone', start_url: './', scope: './' });
    const sizes = m.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes}/${i.purpose}`);
    expect(sizes).toEqual(expect.arrayContaining(['192x192/any', '512x512/any', '512x512/maskable']));
    for (const i of m.icons) expect((await page.request.get(new URL(i.src, page.url()).href)).ok()).toBe(true);
    expect(m.file_handlers[0].accept['application/pdf']).toContain('.pdf');
  });

  test('서비스 워커가 앱 셸을 저장해 오프라인 새로고침 뒤에도 PDF 를 연다', async ({ app, page, context }, info) => {
    test.skip(info.project.name !== 'static', 'static 전용');
    await app.goto();
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    // 첫 방문은 제어 밖이므로 새로고침해 서비스 워커 제어로 들어간다
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // 엔진(WASM)은 BinarySource 가 IndexedDB 에 저장한다. 한 번 열어 두면 오프라인에서도 쓸 수 있다
    await app.open(G.five);
    await context.setOffline(true);
    await page.reload();
    await page.locator('[data-testid=file-input]').waitFor({ state: 'attached' });
    await app.open(G.five);
    expect((await app.summary()).docs).toHaveLength(1);
    await context.setOffline(false);
  });
});
