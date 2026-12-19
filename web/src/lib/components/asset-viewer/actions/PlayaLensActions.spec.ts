import TestWrapper from '#lib/components/TestWrapper.svelte';
import PlayaLensSimilarMediaAction from '#lib/components/asset-viewer/actions/PlayaLensSimilarMediaAction.svelte';
import PlayaLensSocialInboxAction from '#lib/components/asset-viewer/actions/PlayaLensSocialInboxAction.svelte';
import PlayaLensBulkSocialAction from '#lib/components/timeline/actions/PlayaLensBulkSocialAction.svelte';
import { assetMultiSelectManager } from '#lib/managers/asset-multi-select-manager.svelte.ts';
import { toTimelineAsset } from '#lib/utils/timeline-util.ts';
import { factory } from '#test/unit/factories.ts';
import { test } from '#test/unit/fixtures.ts';
import { afterEach, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

afterEach(() => {
  assetMultiSelectManager.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('PlayaLensSimilarMediaAction opens the shared similar media helper', async () => {
  const open = vi.fn();
  vi.stubGlobal('__plSimilar', { open });
  const asset = factory.asset({ originalFileName: 'dust-storm.jpg' });

  const screen = await render(TestWrapper, {
    component: PlayaLensSimilarMediaAction,
    componentProps: { asset, menuItem: false },
  });
  const button = screen.getByRole('button', { name: 'Find Playa Lens similar media' });
  await expect.element(button).toBeVisible();
  await button.click();

  expect(open).toHaveBeenCalledWith(asset.id, { sourceTitle: 'dust-storm.jpg' });
});

test('PlayaLensSocialInboxAction loads context and invokes shared addOne helper', async () => {
  const addOne = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    item: { id: 'inbox-item-1' },
    detail: '',
    networkError: false,
  });
  vi.stubGlobal('__plSocial', { addOne });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() =>
      Promise.resolve(
        Response.json(
          {
            preferred_action: 'add_to_inbox',
            preferred_label: 'Add to Media Inbox',
            preferred_href: '/social/inbox',
          },
          { status: 200 },
        ),
      ),
    ),
  );
  const asset = factory.asset({ originalFileName: 'playa-sunrise.jpg' });

  const screen = await render(TestWrapper, {
    component: PlayaLensSocialInboxAction,
    componentProps: { asset, menuItem: false },
  });
  const button = screen.getByRole('button', { name: 'Add to Media Inbox' });
  await expect.element(button).toBeVisible();
  await button.click();

  await expect.poll(() => addOne.mock.calls.length).toBe(1);
  expect(addOne).toHaveBeenCalledWith(asset.id);
});

test('PlayaLensBulkSocialAction submits both owned and partner-shared selected assets', async () => {
  const addBatch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    created: 2,
    reused: 0,
    errors: 0,
    detail: '',
    networkError: false,
  });
  vi.stubGlobal('__plSocial', {
    SOCIAL_INBOX: '/social/inbox',
    addBatch,
    summarize: () => 'Added 2 assets to Social Inbox',
    composeUrl: (ids: string[]) => `/social/posts/new?assets=${ids.join(',')}`,
  });

  const owned = toTimelineAsset(factory.asset({ id: '11111111-1111-4111-8111-111111111111', ownerId: 'user-owner' }));
  const shared = toTimelineAsset(
    factory.asset({ id: '22222222-2222-4222-8222-222222222222', ownerId: 'user-partner' }),
  );
  assetMultiSelectManager.selectAssets([owned, shared]);

  const screen = await render(TestWrapper, {
    component: PlayaLensBulkSocialAction,
    componentProps: { menuItem: false },
  });
  const button = screen.getByRole('button', { name: 'Add to Social Inbox' });
  await expect.element(button).toBeVisible();
  await button.click();

  await expect.poll(() => addBatch.mock.calls.length).toBe(1);
  expect(addBatch).toHaveBeenCalledWith([owned.id, shared.id]);
  expect(assetMultiSelectManager.assets).toHaveLength(0);
});
