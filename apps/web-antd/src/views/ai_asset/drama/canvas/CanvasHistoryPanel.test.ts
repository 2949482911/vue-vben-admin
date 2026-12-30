// @vitest-environment happy-dom
import { createApp, h, nextTick } from 'vue';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import CanvasHistoryPanel from './CanvasHistoryPanel.vue';

const mocks = vi.hoisted(() => ({
  fetchMaterialList: vi.fn(),
  fetchTaskList: vi.fn(),
}));

vi.mock('#/api', () => ({
  aiAssetApi: {
    fetchMaterialList: mocks.fetchMaterialList,
    fetchTaskList: mocks.fetchTaskList,
  },
}));

async function flushAsync() {
  await Promise.resolve();
  await nextTick();
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  await nextTick();
}

async function mountPanel() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const emitted: unknown[] = [];
  const app = createApp({
    render: () =>
      h(CanvasHistoryPanel, {
        canvasId: 'c1',
        onAdd: (output: unknown) => emitted.push(output),
      }),
  });
  app.mount(container);
  await flushAsync();
  return { app, container, emitted };
}

describe('CanvasHistoryPanel', () => {
  beforeEach(() => {
    mocks.fetchTaskList.mockReset();
    mocks.fetchMaterialList.mockReset();
    mocks.fetchTaskList.mockResolvedValue({
      items: [
        {
          cost: 12,
          execMode: 'sync',
          finishedAt: '2026-12-28T10:00:05',
          id: 1,
          materialIds: ['m1'],
          model: 'seedream',
          skill: 'text2img',
          startedAt: '2026-12-28T10:00:00',
          status: 4,
        },
      ],
      total: 1,
    });
    mocks.fetchMaterialList.mockResolvedValue({
      items: [
        {
          id: 'm1',
          materialType: 'image',
          name: '图1',
          storageUrl: 'https://example.com/a.png',
          thumbnailUrl: 'https://example.com/a-thumb.png',
        },
      ],
      total: 1,
    });
  });

  it('renders generation outputs and emits add', async () => {
    const { app, container, emitted } = await mountPanel();

    expect(container.textContent).toContain('生成历史');
    expect(container.textContent).toContain('图1');
    expect(container.textContent).toContain('seedream');
    const addButton = Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === '加入画布',
    );
    expect(addButton).toBeTruthy();
    addButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await nextTick();
    expect(emitted).toEqual([
      {
        kind: 'image',
        materialId: 'm1',
        name: '图1',
        thumbnailUrl: 'https://example.com/a-thumb.png',
        url: 'https://example.com/a.png',
      },
    ]);

    app.unmount();
    container.remove();
  });

  it('switches to model call records with counts and elapsed time', async () => {
    const { app, container } = await mountPanel();

    const callTab = Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === '模型调用记录',
    );
    expect(callTab).toBeTruthy();
    callTab?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await nextTick();

    expect(container.textContent).toContain('成功 1');
    expect(container.textContent).toContain('执行中 0');
    expect(container.textContent).toContain('排队中 0');
    expect(container.textContent).toContain('失败 0');
    expect(container.textContent).toContain('已成功');
    expect(container.textContent).toContain('5s');
    expect(container.textContent).toContain('成本 12');

    app.unmount();
    container.remove();
  });
});
