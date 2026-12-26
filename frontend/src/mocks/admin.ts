import { enrollmentsOf } from '../features/learning-setup/enrollments';
import { http, HttpResponse } from 'msw';
import type { Schema } from '../shared/api/client';
import { createAdminAssessments, levels } from './data';
import type { DemoStore } from './data';
import { recordId, recordTitle } from '../features/admin/api';
import { isAdminKind } from '../features/admin/AdminPage';
import type { AdminRecord } from '../features/admin/api';

// UI simulator, not a backend parser, authorization test or publish-readiness service.
export function adminHandlers(store: DemoStore, persist: () => void) {
  const error = (status: number, message: string) =>
    HttpResponse.json({ code: 'DEMO_RESPONSE', message, errors: [] }, { status });
  return [
    http.all('*/api/v1/admin/*', async ({ request }) => {
      const user = store.currentUserId && store.users[store.currentUserId]?.profile;
      if (!user) return error(401, 'Đăng nhập để tiếp tục.');
      if (user.role !== 'ADMIN') return error(403, 'Chỉ Admin được mở nội dung này.');
      if (
        !['GET', 'HEAD'].includes(request.method) &&
        request.headers.get('X-CSRF-Token') !== store.csrfToken
      )
        return error(403, 'CSRF không hợp lệ.');
      const url = new URL(request.url),
        [, kind, id, sub, qid] = url.pathname.replace('/api/v1', '').split('/').slice(1);
      if (kind === 'media' && id === 'audio' && request.method === 'POST') {
        const form = await request.formData();
        const file = form.get('file');
        const audioId = crypto.randomUUID();
        const fileName = file instanceof File ? file.name : 'audio.wav';
        const size = file instanceof File ? file.size : 0;
        return HttpResponse.json(
          { audioId, url: `/api/v1/media/audio/${audioId}`, fileName, size },
          { status: 201 },
        );
      }
      if (kind === 'courses' && sub === 'levels' && request.method === 'GET') {
        const items = levels.filter((l) => l.courseId === id);
        return HttpResponse.json({
          items,
          page: 0,
          size: 100,
          totalElements: items.length,
          totalPages: 1,
        });
      }
      if (kind === 'statistics') {
        if (request.method !== 'GET') return error(405, 'Thống kê chỉ hỗ trợ đọc.');
        const courseFilter = url.searchParams.get('courseId') || '';
        const levelFilter = url.searchParams.get('levelId') || '';
        if (
          levelFilter &&
          (!courseFilter ||
            !levels.some((l) => l.levelId === levelFilter && l.courseId === courseFilter))
        )
          return error(400, 'Trình độ phải thuộc khóa học đã chọn.');
        const learners = Object.values(store.users).filter((u) => u.profile.role === 'LEARNER');
        const allCourses = store.adminData.courses as Schema<'Course'>[];
        const allLessons = store.adminData.lessons as Schema<'Lesson'>[];
        const allResults = Object.values(store.results).map((r) => r.data);
        const courses: Schema<'CourseStatistics'>[] = allCourses
          .filter((c) => !courseFilter || c.courseId === courseFilter)
          .map((c) => {
            const cohort = learners.filter((u) => {
              const setup = enrollmentsOf(store.setups[u.profile.userId]).find(
                (item) => item.courseId === c.courseId,
              );
              return !!setup && (!levelFilter || setup.levelId === levelFilter);
            });
            const courseLessonIds = new Set(
              allLessons.filter((l) => l.courseId === c.courseId).map((l) => l.lessonId),
            );
            const averageProgressPercent =
              cohort.length && courseLessonIds.size
                ? Number(
                    (
                      cohort.reduce((sum, u) => {
                        const done = (store.completed[u.profile.userId] || []).filter((lid) =>
                          courseLessonIds.has(lid),
                        ).length;
                        return sum + (done / courseLessonIds.size) * 100;
                      }, 0) / cohort.length
                    ).toFixed(2),
                  )
                : null;
            const completedLessonCount = learners.reduce((sum, u) => {
              const setup = enrollmentsOf(store.setups[u.profile.userId]).find(
                (item) => item.courseId === c.courseId,
              );
              if (levelFilter && setup?.levelId !== levelFilter) return sum;
              return (
                sum +
                (store.completed[u.profile.userId] || []).filter((lid) => courseLessonIds.has(lid))
                  .length
              );
            }, 0);
            const courseResults = allResults.filter(
              (r) =>
                r.courseId === c.courseId && (!levelFilter || r.levelIdAtStart === levelFilter),
            );
            const quizTestResults = courseResults.filter((r) => r.assessmentType !== 'EXERCISE');
            return {
              courseId: c.courseId,
              levelId: levelFilter || null,
              currentLearnerCount: cohort.length,
              averageProgressPercent,
              completedLessonCount,
              attemptCounts: {
                EXERCISE: courseResults.filter((r) => r.assessmentType === 'EXERCISE').length,
                QUIZ: courseResults.filter((r) => r.assessmentType === 'QUIZ').length,
                TEST: courseResults.filter((r) => r.assessmentType === 'TEST').length,
              },
              averageQuizTestScorePercent: quizTestResults.length
                ? Number(
                    (
                      quizTestResults.reduce((sum, r) => sum + r.scorePercent, 0) /
                      quizTestResults.length
                    ).toFixed(2),
                  )
                : null,
            };
          });
        return HttpResponse.json({
          totalLearners: learners.length,
          courses,
          generatedAt: new Date().toISOString(),
          syncState: 'EVENTUAL',
        } satisfies Schema<'Statistics'>);
      }
      if (kind === 'assessments') {
        const list = (store.adminAssessments ||= createAdminAssessments());
        const target = id ? list.find((a) => a.assessmentId === id) : undefined;
        if (request.method === 'GET') {
          if (id)
            return target ? HttpResponse.json(target) : error(404, 'Không tìm thấy bài đánh giá.');
          const courseFilter = url.searchParams.get('courseId') || '';
          const typeFilter = url.searchParams.get('type') || '';
          const filtered = list.filter(
            (a) =>
              (!courseFilter || a.courseId === courseFilter) &&
              (!typeFilter || a.type === typeFilter),
          );
          const page = Number(url.searchParams.get('page') || 0),
            size = Number(url.searchParams.get('size') || 20);
          return HttpResponse.json({
            items: filtered.slice(page * size, (page + 1) * size).map((a) => ({
              assessmentId: a.assessmentId,
              type: a.type,
              courseId: a.courseId,
              lessonId: a.lessonId,
              title: a.title,
              timeLimitSeconds: a.timeLimitSeconds,
              ready: a.ready,
              questionCount: a.questionCount,
            })),
            page,
            size,
            totalElements: filtered.length,
            totalPages: Math.ceil(filtered.length / size),
          });
        }
        if (request.method === 'POST' && !id) {
          const body = (await request.json()) as Schema<'AssessmentCreate'>;
          const created: Schema<'AssessmentDetail'> = {
            assessmentId: crypto.randomUUID(),
            type: body.type,
            courseId: body.courseId,
            lessonId: body.lessonId || null,
            title: body.title.trim(),
            timeLimitSeconds: body.type === 'EXERCISE' ? null : body.timeLimitSeconds,
            ready: false,
            questionCount: 0,
            questions: [],
          };
          list.push(created);
          persist();
          return HttpResponse.json(created, { status: 201 });
        }
        if (request.method === 'PATCH' && id && !sub) {
          if (!target) return error(404, 'Không tìm thấy bài đánh giá.');
          const body = (await request.json()) as Schema<'AssessmentPatch'>;
          if (body.ready === true && target.questions.length === 0)
            return error(409, 'Cần ít nhất một câu hỏi hợp lệ trước khi bật sẵn sàng.');
          if (body.title !== undefined) target.title = body.title.trim();
          if (body.timeLimitSeconds !== undefined) target.timeLimitSeconds = body.timeLimitSeconds;
          if (body.ready !== undefined) target.ready = body.ready;
          persist();
          return HttpResponse.json(target);
        }
        if (
          sub === 'questions' &&
          ((request.method === 'POST' && !qid) || (request.method === 'PUT' && qid))
        ) {
          if (!target) return error(404, 'Không tìm thấy bài đánh giá.');
          const body = (await request.json()) as Schema<'QuestionWrite'>;
          if (request.method === 'POST') {
            const added: Schema<'AdminQuestion'> = { ...body, questionId: crypto.randomUUID() };
            target.questions.push(added);
            target.questionCount = target.questions.length;
            persist();
            return HttpResponse.json(added, { status: 201 });
          }
          const idx = target.questions.findIndex((q) => q.questionId === qid);
          if (idx < 0) return error(404, 'Không tìm thấy câu hỏi.');
          const updated: Schema<'AdminQuestion'> = { ...body, questionId: qid! };
          target.questions[idx] = updated;
          persist();
          return HttpResponse.json(updated);
        }
        return error(405, 'Thao tác không được hỗ trợ.');
      }
      if (!isAdminKind(kind))
        return error(
          503,
          'Import file cần backend thật để kiểm tra cấu trúc và ghi dữ liệu. Chế độ demo không phân tích file.',
        );
      const rows =
        kind === 'users' ? Object.values(store.users).map((u) => u.profile) : store.adminData[kind];
      const current = rows.find((r) => recordId(r) === id);
      if (request.method === 'GET') {
        if (id) return current ? HttpResponse.json(current) : error(404, 'Không tìm thấy bản ghi.');
        const q = url.searchParams.get('q')?.toLocaleLowerCase() || '';
        const filter = ['courseId', 'moduleId', 'lessonId'].find((key) =>
          url.searchParams.has(key),
        );
        const filtered = rows.filter(
          (r) =>
            (!q ||
              `${recordTitle(r)} ${'email' in r ? r.email : ''}`.toLocaleLowerCase().includes(q)) &&
            (!filter || String(r[filter as keyof typeof r]) === url.searchParams.get(filter)),
        );
        const page = Number(url.searchParams.get('page') || 0),
          size = Number(url.searchParams.get('size') || 20);
        return HttpResponse.json({
          items: filtered.slice(page * size, (page + 1) * size),
          page,
          size,
          totalElements: filtered.length,
          totalPages: Math.ceil(filtered.length / size),
        });
      }
      if (!['POST', 'PATCH'].includes(request.method)) return error(405, 'Không có thao tác xóa.');
      const body = (await request.json()) as Record<string, unknown>;
      if (kind === 'users') {
        if (!id || !current || !('role' in current) || current.role !== 'LEARNER')
          return error(403, 'Chỉ cập nhật Learner.');
        const allowed = ['fullName', 'status'];
        if (Object.keys(body).some((key) => !allowed.includes(key)))
          return error(400, 'Trường ngoài whitelist.');
        Object.assign(current, body);
        persist();
        return HttpResponse.json(current);
      }
      if (request.method === 'PATCH') {
        if (!current) return error(404, 'Không tìm thấy bản ghi.');
        if (kind === 'lessons' && body.published === true)
          return error(
            409,
            'Demo chưa xác minh Exercise readiness. Dùng backend thật để xuất bản.',
          );
        Object.assign(current, body);
        persist();
        return HttpResponse.json(current);
      }
      if (kind === 'vocabulary') return error(405, 'Từ vựng mới chỉ được import.');
      const idKey = {
        courses: 'courseId',
        modules: 'moduleId',
        lessons: 'lessonId',
        'learning-contents': 'contentId',
      }[kind];
      const added = {
        ...body,
        [idKey]: crypto.randomUUID(),
        published: false,
        ...(kind === 'learning-contents' ? { availability: 'AVAILABLE' } : {}),
      } as unknown as AdminRecord;
      store.adminData[kind].push(added);
      persist();
      return HttpResponse.json(added, { status: 201 });
    }),
  ];
}
