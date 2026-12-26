import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { demoStore, server } from '../../../tests/setup';
import { demoId, vocabulary } from '../../mocks/data';
import { VocabularyPage } from './VocabularyPage';
import type { Schema } from '../../shared/api/client';
import { LearningProvider } from '../learning-setup/LearningProvider';
import { AuthProvider } from '../auth/AuthProvider';
import { ankiStorageKey } from './ankiStore';

const saved: Schema<'SavedVocabulary'> = {
  vocabularyId: demoId(301),
  addedAt: new Date().toISOString(),
  availability: 'UNAVAILABLE',
  content: null,
};
const show = () =>
  render(
    <MemoryRouter>
      <AuthProvider>
        <LearningProvider>
          <VocabularyPage />
        </LearningProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
it('keeps an unavailable relation removable and does not drop it when Remove fails', async () => {
  demoStore.saved[demoId(900)] = [saved];
  let removes = 0;
  server.use(
    http.delete('*/api/v1/me/vocabulary/:id', () => {
      if (++removes === 1)
        return HttpResponse.json(
          { code: 'UNAVAILABLE', message: 'Thử lại sau', errors: [] },
          { status: 503 },
        );
      demoStore.saved[demoId(900)] = [];
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const user = userEvent.setup();
  show();
  await screen.findByRole('heading', { name: 'Từ vựng không khả dụng' });
  await user.click(screen.getByRole('button', { name: 'Bỏ lưu' }));
  await screen.findByText('Vui lòng thử lại sau ít phút.');
  expect(screen.getByRole('button', { name: 'Bỏ lưu' })).toBeEnabled();
  expect(demoStore.saved[demoId(900)]).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Bỏ lưu' }));
  await screen.findByText('Bạn chưa lưu từ nào.');
  expect(removes).toBe(2);
});
it('uses the current source, fetches every page and distinguishes no search match', async () => {
  const pages: number[] = [];
  server.use(
    http.get('*/api/v1/me/vocabulary', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'));
      pages.push(page);
      return HttpResponse.json({
        items: Array.from({ length: page ? 1 : 100 }, (_, i) => ({
          ...saved,
          vocabularyId: demoId(1000 + 100 * page + i),
          availability: 'AVAILABLE',
          content: {
            word: page ? 'updated source' : `first source ${i}`,
            meaning: 'Nghĩa mới',
            phonetic: null,
            example: null,
          },
        })),
        page,
        size: 100,
        totalElements: 101,
        totalPages: 2,
      });
    }),
  );
  const user = userEvent.setup();
  show();
  await screen.findByRole('heading', { name: 'first source 0' });
  expect(pages).toEqual([0, 1]);
  expect(screen.getAllByRole('article')).toHaveLength(10);
  expect(screen.queryByText('updated source')).not.toBeInTheDocument();
  const top = within(screen.getByRole('navigation', { name: 'Phân trang đầu danh sách' }));
  const bottom = within(screen.getByRole('navigation', { name: 'Phân trang cuối danh sách' }));
  expect(top.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
  await user.click(bottom.getByRole('button', { name: 'Trang sau' }));
  expect(top.getByRole('combobox')).toHaveValue('2');
  expect(screen.getByText('11–20 / 101 từ')).toBeVisible();
  await user.selectOptions(top.getByRole('combobox'), '11');
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByRole('heading', { name: 'updated source' })).toBeVisible();
  expect(bottom.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Ôn thẻ này' }));
  expect(screen.getByText('Thẻ 1 / 1')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Về danh sách từ' }));
  expect(screen.getByRole('heading', { name: 'updated source' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Chưa nhớ (101)' }));
  expect(screen.getByRole('heading', { name: 'first source 0' })).toBeVisible();
  const search = screen.getByLabelText('Tìm từ đã lưu');
  await user.type(search, 'updated');
  expect(screen.getByRole('heading', { name: 'updated source' })).toBeVisible();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  await user.clear(search);
  await user.type(search, 'absent');
  await screen.findByText('Không tìm thấy từ phù hợp.');
  expect(screen.queryByText('Bạn chưa lưu từ nào.')).not.toBeInTheDocument();
});
it('shows a source outage instead of presenting an empty collection and can retry', async () => {
  let count = 0;
  server.use(
    http.get('*/api/v1/me/vocabulary', () =>
      ++count === 1
        ? HttpResponse.json(
            { code: 'UNAVAILABLE', message: 'Nguồn tạm lỗi', errors: [] },
            { status: 503 },
          )
        : HttpResponse.json({ items: [], page: 0, size: 100, totalElements: 0, totalPages: 0 }),
    ),
  );
  const user = userEvent.setup();
  show();
  await screen.findByText('Dịch vụ đang tạm gián đoạn.');
  expect(screen.queryByText('Bạn chưa lưu từ nào.')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Thử lại' }));
  await screen.findByText('Bạn chưa lưu từ nào.');
});

it('flips flashcards, sorts words into Chưa nhớ / Đã nhớ columns, and re-reviews each column', async () => {
  demoStore.saved[demoId(900)] = vocabulary.slice(0, 2).map((w) => ({
    vocabularyId: w.vocabularyId,
    addedAt: new Date().toISOString(),
    availability: 'AVAILABLE',
    content: {
      word: w.word,
      meaning: w.meaning,
      phonetic: w.phonetic,
      example: w.example,
    },
  }));
  const user = userEvent.setup();
  show();

  const study = await screen.findByRole('button', { name: /^Học Flashcard$/ });
  expect(screen.queryByRole('region', { name: 'Học và ôn Flashcard' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'restaurant' })).toBeVisible();
  await user.click(study);
  let stage = await screen.findByRole('region', { name: 'Học và ôn Flashcard' });
  expect(within(stage).getByText('Thẻ 1 / 2')).toBeVisible();
  expect(within(stage).queryByText('nhà hàng')).not.toBeInTheDocument();

  await user.click(within(stage).getByRole('button', { name: 'Lật thẻ' }));
  expect(within(stage).getByText('nhà hàng')).toBeVisible();

  await user.click(within(stage).getByRole('button', { name: /^Đã nhớ$/ }));
  expect(within(stage).getByText('Thẻ 2 / 2')).toBeVisible();

  await user.click(within(stage).getByRole('button', { name: /^Chưa nhớ$/ }));
  expect(within(stage).getByText(/Bạn vừa ôn xong 2 thẻ: 1 Đã nhớ · 1 Chưa nhớ/)).toBeVisible();

  await user.click(within(stage).getByRole('button', { name: 'Về danh sách từ' }));
  const allWords = screen.getByRole('region', { name: 'Tất cả từ đã lưu' });
  expect(within(allWords).getByRole('heading', { name: 'restaurant' })).toBeVisible();
  expect(within(allWords).getByRole('heading', { name: 'reservation' })).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Đã nhớ' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Chưa nhớ (1)' }));
  const learningCol = screen.getByRole('region', { name: 'Chưa nhớ' });
  expect(within(learningCol).getByRole('heading', { name: 'reservation' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Học Flashcard' }));
  stage = screen.getByRole('region', { name: 'Học và ôn Flashcard' });
  expect(within(stage).getByText('Thẻ 1 / 1')).toBeVisible();
  expect(within(stage).getByText('reservation')).toBeVisible();

  await user.click(within(stage).getByRole('button', { name: 'Về danh sách từ' }));
  await user.click(screen.getByRole('button', { name: 'Đã nhớ (1)' }));
  expect(screen.queryByRole('region', { name: 'Chưa nhớ' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^Học Flashcard$/ }));
  stage = screen.getByRole('region', { name: 'Học và ôn Flashcard' });
  expect(within(stage).getByText('Thẻ 1 / 1')).toBeVisible();
  expect(within(stage).getByText('restaurant')).toBeVisible();
});

const copy = (id: number, word: string, meaning: string): Schema<'SavedVocabulary'> => ({
  vocabularyId: demoId(id),
  addedAt: new Date().toISOString(),
  availability: 'AVAILABLE',
  content: { word, meaning, phonetic: null, example: null },
});

it('shows a word saved from several lessons once, searches it in either language and removes every copy', async () => {
  demoStore.saved[demoId(900)] = [
    copy(1301, 'meeting', 'cuộc họp'),
    copy(1302, 'bank', 'ngân hàng'),
    copy(1303, ' Meeting ', 'Cuộc  họp'),
    copy(1304, 'bank', 'bờ sông'),
    copy(1305, 'meeting', 'cuộc họp'),
  ];
  // The most recently reviewed copy carries the learner's state for the whole word.
  sessionStorage.setItem(
    ankiStorageKey(demoId(900)),
    JSON.stringify({
      [demoId(1303)]: { bucket: 'remembered', reviews: 2, updatedAt: '2026-12-20T00:00:00.000Z' },
      [demoId(1305)]: { bucket: 'learning', reviews: 1, updatedAt: '2026-12-19T00:00:00.000Z' },
    }),
  );
  const user = userEvent.setup();
  show();
  await screen.findByRole('button', { name: 'Tất cả (3)' });
  expect(screen.getByRole('button', { name: 'Chưa nhớ (2)' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Đã nhớ (1)' })).toBeVisible();

  const search = screen.getByLabelText('Tìm từ đã lưu');
  for (const query of ['MEETING', 'CUỘC HỌP', '  meeting ', 'cuộc họp'.normalize('NFD')]) {
    await user.clear(search);
    await user.type(search, query);
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: /meeting/i, level: 3 })).toBeVisible();
  }
  await user.clear(search);
  await user.type(search, 'bank');
  expect(screen.getAllByRole('article')).toHaveLength(2);
  await user.clear(search);
  await user.type(search, 'absent');
  await screen.findByText('Không tìm thấy từ phù hợp.');
  await user.click(screen.getByRole('button', { name: 'Xóa tìm kiếm' }));
  expect(screen.getAllByRole('article')).toHaveLength(3);

  await user.type(search, 'meeting');
  await user.click(screen.getByRole('button', { name: 'Bỏ lưu' }));
  await screen.findByRole('button', { name: 'Tất cả (2)' });
  expect(demoStore.saved[demoId(900)].map((entry) => entry.vocabularyId)).toEqual([
    demoId(1302),
    demoId(1304),
  ]);
});

it('reviews only the chosen word until the learner picks a whole deck', async () => {
  demoStore.saved[demoId(900)] = [
    copy(1401, 'agenda', 'chương trình họp'),
    copy(1402, 'invoice', 'hóa đơn'),
    copy(1403, 'budget', 'ngân sách'),
    saved,
  ];
  const user = userEvent.setup();
  show();
  const article = (await screen.findByRole('heading', { name: 'invoice' })).closest('article')!;
  await user.click(within(article).getByRole('button', { name: 'Ôn thẻ này' }));
  const stage = screen.getByRole('region', { name: 'Học và ôn Flashcard' });
  const decks = within(within(stage).getByRole('group', { name: 'Bộ thẻ đang ôn' }));
  expect(within(stage).getByText('Thẻ 1 / 1')).toBeVisible();
  expect(within(stage).getByText('invoice')).toBeVisible();
  expect(decks.getByRole('button', { name: /Tất cả/ })).toHaveAttribute('aria-pressed', 'false');

  await user.click(within(stage).getByRole('button', { name: /^Đã nhớ$/ }));
  expect(within(stage).getByText(/Bạn vừa ôn xong 1 thẻ: 1 Đã nhớ · 0 Chưa nhớ/)).toBeVisible();
  await user.click(within(stage).getByRole('button', { name: 'Ôn lại thẻ này' }));
  expect(within(stage).getByText('Thẻ 1 / 1')).toBeVisible();
  await user.click(within(stage).getByRole('button', { name: 'Ôn lại từ đầu' }));
  expect(within(stage).getByText('Thẻ 1 / 1')).toBeVisible();
  expect(within(stage).getByText('invoice')).toBeVisible();

  // The fourth saved word has no data, so the whole deck skips it.
  await user.click(decks.getByRole('button', { name: /Tất cả/ }));
  expect(within(stage).getByText('Thẻ 1 / 3')).toBeVisible();
  expect(decks.getByRole('button', { name: /Tất cả/ })).toHaveAttribute('aria-pressed', 'true');
});
