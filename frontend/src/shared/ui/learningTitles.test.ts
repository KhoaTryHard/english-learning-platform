import { assessmentDuration, assessmentTitle, lessonDisplay, moduleTitle } from './learningTitles';

it('keeps course-wide TOEIC lesson numbers when the local order restarts', () => {
  const lesson = { orderNo: 1, title: 'RD 1.13 - Branch closure' };
  expect(lessonDisplay(lesson)).toEqual({
    number: 13,
    title: 'Branch closure',
    skill: 'Luyện nghe',
  });
  expect(assessmentTitle(`${lesson.title} - Exercise`)).toBe('Bài 13 · Branch closure');
  expect(
    moduleTitle({
      title: 'RD 1.4 - Listening',
      lessons: [lesson, { orderNo: 2, title: 'RD 1.14 - Weekend sunshine' }],
    }),
  ).toBe('Luyện nghe · Bài 13–14');
});

it('identifies the skill and type of each TOEIC test', () => {
  expect(assessmentTitle('RD 2 - QUIZ 1')).toBe('Kiểm tra nhanh 1 · Ngữ pháp');
  expect(assessmentTitle('RD 3 - TEST 3')).toBe('Kiểm tra tổng hợp 3 · Đọc hiểu');
});

it('preserves titles outside the import format', () => {
  const title = 'Office English - Exercise';
  expect(assessmentTitle(title)).toBe(title);
  expect(lessonDisplay({ title, orderNo: 3 }).title).toBe(title);
  expect(moduleTitle({ title, lessons: [] })).toBe(title);
});

it('shows exact Quiz and Test durations without rounding up partial minutes', () => {
  expect(assessmentDuration(null)).toBe('Không giới hạn');
  expect(assessmentDuration(15)).toBe('15 giây');
  expect(assessmentDuration(90)).toBe('1 phút 30 giây');
  expect(assessmentDuration(1200)).toBe('20 phút');
});
