import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { server } from '../../../tests/setup';
import { courses, demoId } from '../../mocks/data';
import { LearningProvider } from '../learning-setup/LearningProvider';
import { ResultPage } from './ResultPage';

it('shows weighted points, timeout and a link to retake the same Quiz', async () => {
  server.use(
    http.get('*/api/v1/results/:id', () =>
      HttpResponse.json({
        resultId: demoId(801),
        submissionId: demoId(71),
        assessmentId: demoId(510),
        assessmentType: 'QUIZ',
        courseId: courses[0].courseId,
        levelIdAtStart: demoId(101),
        lessonId: null,
        status: 'TIMEOUT',
        earnedPoints: 1.5,
        maxPoints: 2.5,
        scorePercent: 60,
        completedAt: '2026-11-09T12:00:00Z',
        progressSync: 'EVENTUAL',
      }),
    ),
  );
  render(
    <MemoryRouter initialEntries={['/results/' + demoId(801)]}>
      <LearningProvider>
        <Routes>
          <Route path="/results/:resultId" element={<ResultPage />} />
        </Routes>
      </LearningProvider>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: /Điểm đạt được/ })).toHaveTextContent(
    '1.5/2.5',
  );
  expect(screen.getByText('60%')).toBeVisible();
  expect(screen.getByText('ĐÃ HẾT GIỜ')).toBeVisible();
  expect(screen.getByText(/đáp án đã lưu/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Làm lại' })).toHaveAttribute(
    'href',
    '/assessments/' + demoId(510),
  );
});
