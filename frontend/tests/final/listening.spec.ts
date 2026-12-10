import {
  test,
  expect,
  api,
  createLesson,
  register,
  login,
  chooseSetup,
  unique,
  screenReceipt,
} from './support';
import type { Schema } from '../../src/shared/api/client';

// Public synthetic fixture pinned to the verified asset commit; no request interception.
const resourceUrl =
  'https://raw.githubusercontent.com/KhoaTryHard/english-learning-platform/a07e7e88d7708104919dda552f6534f40ac7f872/docs/fixtures/final-listening-greetings.wav';

test('LIVE Listening: owner validates audio and browser decodes and plays the published resource', async ({
  page,
  admin,
}, info) => {
  const fixture = await createLesson(admin, `Listening ${unique()}`);
  const content = await api<Schema<'LearningContent'>>(
    admin,
    'POST',
    '/admin/learning-contents',
    {
      lessonId: fixture.lesson.lessonId,
      type: 'LISTENING',
      title: 'English greetings audio',
      text: 'Hello! My name is Anna. I am learning English.',
      resourceUrl,
    },
    201,
  );
  expect(content.availability).toBe('AVAILABLE');
  await api(admin, 'PATCH', `/admin/learning-contents/${content.contentId}`, { published: true });
  const learner = await register(page, 'Listening learner');
  await login(page, learner.email);
  await chooseSetup(page);
  await page.goto(`/lessons/${fixture.lesson.lessonId}`);
  const audio = page.locator('audio');
  await expect(audio).toHaveAttribute('src', resourceUrl);
  await audio.evaluate(async (element: HTMLAudioElement) => {
    element.muted = true;
    await element.play();
  });
  await expect
    .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
    .toBeGreaterThan(0.1);
  expect(
    await audio.evaluate(
      (element: HTMLAudioElement) =>
        Number.isFinite(element.duration) && element.duration > 1 && element.error === null,
    ),
  ).toBe(true);
  await audio.evaluate((element: HTMLAudioElement) => element.pause());
  await screenReceipt(page, info, 'listening-playback');
});
