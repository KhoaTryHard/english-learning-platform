import type { Schema } from '../shared/api/client';
import type { AdminKind, AdminRecord } from '../features/admin/api';

export const demoId = (n: number) => `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
export const DEMO_EMAIL = 'hung.demo@example.com';
export const DEMO_PASSWORD = 'LearningDemo2026!';
export const DEMO_SEED_VERSION = 3;

export const courses: Schema<'Course'>[] = [
  { courseId: demoId(1), name: 'Tiếng Anh B1', published: true },
  { courseId: demoId(2), name: 'Tiếng Anh giao tiếp', published: true },
  { courseId: demoId(3), name: 'Tiếng Anh Công sở', published: true },
];
export const levels: Schema<'Level'>[] = [
  { levelId: demoId(11), courseId: demoId(1), name: 'B1' },
  { levelId: demoId(12), courseId: demoId(1), name: 'B2' },
  { levelId: demoId(21), courseId: demoId(2), name: 'A1' },
  { levelId: demoId(22), courseId: demoId(2), name: 'A2' },
  { levelId: demoId(31), courseId: demoId(3), name: 'B1' },
  { levelId: demoId(32), courseId: demoId(3), name: 'B2' },
];
export const modules: Schema<'Module'>[] = [
  {
    moduleId: demoId(101),
    courseId: demoId(1),
    title: 'Daily Communication',
    orderNo: 1,
    published: true,
  },
  {
    moduleId: demoId(102),
    courseId: demoId(2),
    title: 'Everyday English',
    orderNo: 1,
    published: true,
  },
  {
    moduleId: demoId(103),
    courseId: demoId(2),
    title: 'Travel & Culture',
    orderNo: 2,
    published: true,
  },
  {
    moduleId: demoId(104),
    courseId: demoId(3),
    title: 'Workplace Emails & Meetings',
    orderNo: 1,
    published: true,
  },
];
export const lessons: Schema<'Lesson'>[] = [
  {
    lessonId: demoId(201),
    moduleId: demoId(101),
    courseId: demoId(1),
    title: 'At the Restaurant',
    content: 'Bắt đầu với những từ bạn sẽ gặp trong một thực đơn và cách gọi món lịch sự.',
    orderNo: 1,
    published: true,
  },
  {
    lessonId: demoId(202),
    moduleId: demoId(101),
    courseId: demoId(1),
    title: 'Daily Greetings',
    content: 'Chào hỏi, bắt chuyện tự nhiên và giới thiệu bản thân nơi học tập, làm việc.',
    orderNo: 2,
    published: true,
  },
  {
    lessonId: demoId(203),
    moduleId: demoId(102),
    courseId: demoId(2),
    title: 'A friendly conversation',
    content: 'Làm quen với một người bạn mới và hỏi thăm cuộc sống hằng ngày.',
    orderNo: 1,
    published: true,
  },
  {
    lessonId: demoId(204),
    moduleId: demoId(102),
    courseId: demoId(2),
    title: 'Shopping & Directions',
    content: 'Hỏi đường, hỏi giá và thanh toán khi đi mua sắm.',
    orderNo: 2,
    published: true,
  },
  {
    lessonId: demoId(205),
    moduleId: demoId(103),
    courseId: demoId(2),
    title: 'At the Airport',
    content: 'Làm thủ tục chuyến bay, hành lý và đọc thông tin cửa khởi hành.',
    orderNo: 1,
    published: true,
  },
  {
    lessonId: demoId(206),
    moduleId: demoId(104),
    courseId: demoId(3),
    title: 'Writing Clear Emails',
    content: 'Viết email công việc ngắn gọn, rõ ý và lịch sự.',
    orderNo: 1,
    published: true,
  },
  {
    lessonId: demoId(207),
    moduleId: demoId(104),
    courseId: demoId(3),
    title: 'Team Standup Meetings',
    content: 'Cập nhật tiến độ công việc và nêu vướng mắc trong cuộc họp nhóm.',
    orderNo: 2,
    published: true,
  },
];
export const vocabulary: Schema<'Vocabulary'>[] = [
  {
    vocabularyId: demoId(301),
    lessonId: demoId(201),
    courseId: demoId(1),
    word: 'restaurant',
    meaning: 'nhà hàng',
    phonetic: '/ˈres.tər.ɒnt/',
    example: 'We had dinner at a restaurant.',
    published: true,
  },
  {
    vocabularyId: demoId(302),
    lessonId: demoId(201),
    courseId: demoId(1),
    word: 'reservation',
    meaning: 'sự đặt chỗ',
    phonetic: '/ˌrez.əˈveɪ.ʃən/',
    example: 'I made a reservation for two.',
    published: true,
  },
  {
    vocabularyId: demoId(303),
    lessonId: demoId(202),
    courseId: demoId(1),
    word: 'greeting',
    meaning: 'lời chào',
    phonetic: '/ˈɡriː.tɪŋ/',
    example: 'She gave us a warm greeting.',
    published: true,
  },
  {
    vocabularyId: demoId(304),
    lessonId: demoId(201),
    courseId: demoId(1),
    word: 'appetizer',
    meaning: 'món khai vị',
    phonetic: '/ˈæp.ə.taɪ.zər/',
    example: 'Would you like to order an appetizer first?',
    published: true,
  },
  {
    vocabularyId: demoId(305),
    lessonId: demoId(201),
    courseId: demoId(1),
    word: 'recommend',
    meaning: 'gợi ý, giới thiệu món',
    phonetic: '/ˌrek.əˈmend/',
    example: 'What dish do you recommend today?',
    published: true,
  },
  {
    vocabularyId: demoId(306),
    lessonId: demoId(202),
    courseId: demoId(1),
    word: 'colleague',
    meaning: 'đồng nghiệp',
    phonetic: '/ˈkɒl.iːɡ/',
    example: 'Let me introduce you to my colleague, Lan.',
    published: true,
  },
  {
    vocabularyId: demoId(307),
    lessonId: demoId(202),
    courseId: demoId(1),
    word: 'acquaintance',
    meaning: 'người quen',
    phonetic: '/əˈkweɪn.təns/',
    example: 'He is a business acquaintance from Hanoi.',
    published: true,
  },
  {
    vocabularyId: demoId(308),
    lessonId: demoId(203),
    courseId: demoId(2),
    word: 'neighborhood',
    meaning: 'khu phố, vùng lân cận',
    phonetic: '/ˈneɪ.bə.hʊd/',
    example: 'There is a quiet café in my neighborhood.',
    published: true,
  },
  {
    vocabularyId: demoId(309),
    lessonId: demoId(204),
    courseId: demoId(2),
    word: 'receipt',
    meaning: 'hóa đơn mua hàng',
    phonetic: '/rɪˈsiːt/',
    example: 'Please keep your receipt in case you need an exchange.',
    published: true,
  },
  {
    vocabularyId: demoId(310),
    lessonId: demoId(205),
    courseId: demoId(2),
    word: 'itinerary',
    meaning: 'lịch trình chuyến đi',
    phonetic: '/aɪˈtɪn.ər.ər.i/',
    example: 'I sent our flight itinerary to your email.',
    published: true,
  },
  {
    vocabularyId: demoId(311),
    lessonId: demoId(206),
    courseId: demoId(3),
    word: 'attachment',
    meaning: 'tệp đính kèm',
    phonetic: '/əˈtætʃ.mənt/',
    example: 'Please find the weekly report in the attachment.',
    published: true,
  },
  {
    vocabularyId: demoId(312),
    lessonId: demoId(207),
    courseId: demoId(3),
    word: 'agenda',
    meaning: 'chương trình cuộc họp',
    phonetic: '/əˈdʒen.də/',
    example: 'Let us review the three main items on today’s agenda.',
    published: true,
  },
];
export const contents: Schema<'LearningContent'>[] = [
  {
    contentId: demoId(401),
    lessonId: demoId(201),
    type: 'GRAMMAR',
    title: 'Đưa ra lời đề nghị lịch sự',
    text: 'Could I have + danh từ, please?\nDùng khi bạn muốn gọi món hoặc nhờ nhân viên mang một thứ gì đó.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(402),
    lessonId: demoId(201),
    type: 'LISTENING',
    title: 'Ordering dinner',
    text: 'Nghe đoạn hội thoại gọi món tại nhà hàng.',
    resourceUrl: null,
    published: true,
    availability: 'UNAVAILABLE',
  },
  {
    contentId: demoId(403),
    lessonId: demoId(201),
    type: 'READING',
    title: 'A family dinner',
    text: 'Last Friday, Minh and his family visited a small restaurant near their home. They ordered soup, grilled fish, and a fresh salad. The waiter was friendly and explained the daily specials. Everyone enjoyed the meal and planned to return the following weekend.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(404),
    lessonId: demoId(202),
    type: 'GRAMMAR',
    title: 'Mẫu câu chào hỏi theo ngữ cảnh',
    text: 'Good morning / Good afternoon dùng trong bối cảnh trang trọng.\nHow have you been? dùng khi gặp lại người quen đã lâu không trò chuyện.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(405),
    lessonId: demoId(202),
    type: 'READING',
    title: 'First day at the office',
    text: 'On Monday morning, Linh arrived at her new workplace ten minutes early. She greeted the receptionist warmly and met her teammate Nam near the meeting room. A brief, friendly introduction helped everyone feel comfortable right away.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(406),
    lessonId: demoId(203),
    type: 'GRAMMAR',
    title: 'Hỏi thăm bằng thì Hiện tại đơn',
    text: 'Where do you live? / What do you do in your free time?\nDùng trợ động từ do/does để hỏi về thói quen và cuộc sống hằng ngày.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(407),
    lessonId: demoId(203),
    type: 'READING',
    title: 'Coffee in the neighborhood',
    text: 'Every Saturday morning, Khoa walks to a small coffee shop in his neighborhood. While waiting for his drink, he often chats with a neighbor about local markets, weekend weather, and favorite books.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(408),
    lessonId: demoId(204),
    type: 'GRAMMAR',
    title: 'Hỏi giá và xin chỉ đường lịch sự',
    text: 'Excuse me, how much is this…? / Could you tell me the way to…?\nLuôn mở đầu bằng Excuse me để tạo thiện cảm khi hỏi người lạ.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(409),
    lessonId: demoId(204),
    type: 'READING',
    title: 'Buying a gift',
    text: 'An needed a birthday notebook for her friend. The shop assistant showed her two sizes on the second shelf and offered a gift bag at checkout. An kept the receipt inside her wallet.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(410),
    lessonId: demoId(205),
    type: 'GRAMMAR',
    title: 'Giới từ thời gian và cửa khởi hành',
    text: 'Board at Gate 12 · Arrive at 9:30 AM · Check in two hours before departure.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(411),
    lessonId: demoId(205),
    type: 'READING',
    title: 'Checking in smoothly',
    text: 'Passengers who check their flight itinerary the night before usually move through airport security faster. Keep your passport and boarding pass ready before reaching the counter.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(412),
    lessonId: demoId(206),
    type: 'GRAMMAR',
    title: 'Mở đầu và kết thúc email công việc',
    text: 'I am writing to follow up on… / Please find the report attached.\nKết thúc bằng Best regards hoặc Sincerely tùy mức độ trang trọng.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(413),
    lessonId: demoId(206),
    type: 'READING',
    title: 'A concise project update',
    text: 'A clear email states its main purpose in the first two sentences. Including bullet points and naming the attachment clearly saves teammates several minutes of back-and-forth questions.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(414),
    lessonId: demoId(207),
    type: 'GRAMMAR',
    title: 'Báo cáo tiến độ nhanh trong Standup',
    text: 'Yesterday I completed… · Today I am working on… · Currently I am waiting for…',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
  {
    contentId: demoId(415),
    lessonId: demoId(207),
    type: 'READING',
    title: 'Keeping meetings focused',
    text: 'Sharing a short agenda ten minutes before a standup keeps discussion under fifteen minutes. Each member highlights completed work, next steps, and any blocker needing help.',
    resourceUrl: null,
    published: true,
    availability: 'AVAILABLE',
  },
];
export const questions: Schema<'PublicQuestion'>[] = [
  {
    questionId: demoId(601),
    questionType: 'SINGLE_CHOICE',
    content: 'Which sentence is the most polite way to ask for the menu?',
    points: 1,
    options: [
      { optionId: demoId(701), text: 'Give me the menu.' },
      { optionId: demoId(702), text: 'Could I have the menu, please?' },
      { optionId: demoId(703), text: 'I want menu now.' },
      { optionId: demoId(704), text: 'Menu here.' },
    ],
  },
  {
    questionId: demoId(602),
    questionType: 'TRUE_FALSE',
    content: '“Reservation” means the bill you receive after a meal.',
    points: 1,
  },
];
export const assessments: Schema<'Assessment'>[] = [
  ...lessons.map((lesson, i): Schema<'Assessment'> => ({
    assessmentId: demoId(501 + i),
    type: 'EXERCISE',
    courseId: lesson.courseId,
    lessonId: lesson.lessonId,
    title: `Bài tập — ${lesson.title}`,
    timeLimitSeconds: null,
    ready: true,
    questionCount: questions.length,
  })),
  {
    assessmentId: demoId(510),
    type: 'QUIZ',
    courseId: demoId(1),
    lessonId: null,
    title: 'Quiz — Daily Communication',
    timeLimitSeconds: 1200,
    ready: true,
    questionCount: questions.length,
  },
  {
    assessmentId: demoId(511),
    type: 'TEST',
    courseId: demoId(1),
    lessonId: null,
    title: 'Test — Tiếng Anh B1',
    timeLimitSeconds: 1800,
    ready: true,
    questionCount: questions.length,
  },
  {
    assessmentId: demoId(512),
    type: 'QUIZ',
    courseId: demoId(2),
    lessonId: null,
    title: 'Quiz — Everyday English',
    timeLimitSeconds: 1200,
    ready: true,
    questionCount: questions.length,
  },
  {
    assessmentId: demoId(513),
    type: 'QUIZ',
    courseId: demoId(3),
    lessonId: null,
    title: 'Quiz — Workplace Emails',
    timeLimitSeconds: 1200,
    ready: true,
    questionCount: questions.length,
  },
];

export const adminQuestions: Schema<'AdminQuestion'>[] = questions.map((q) =>
  q.questionType === 'SINGLE_CHOICE'
    ? { ...q, correctOptionId: demoId(702) }
    : { ...q, correctAnswer: false },
);

export function createAdminAssessments(): Schema<'AssessmentDetail'>[] {
  return assessments.map((a) => ({
    ...structuredClone(a),
    questions: structuredClone(adminQuestions),
  }));
}

export interface DemoStore {
  seedVersion?: number;
  adminData: Record<AdminKind, AdminRecord[]>;
  adminAssessments: Schema<'AssessmentDetail'>[];
  users: Record<string, { profile: Schema<'Profile'>; passwordHash: string }>;
  currentUserId: string | null;
  csrfToken: string;
  setups: Record<string, Schema<'Setup'>>;
  saved: Record<string, Schema<'SavedVocabulary'>[]>;
  attempts: Record<string, { userId: string; data: Schema<'Attempt'> }>;
  results: Record<string, { userId: string; data: Schema<'Result'> }>;
  idempotency: Record<string, string>;
  history: Record<string, Schema<'HistoryEntry'>[]>;
  completed: Record<string, string[]>;
}

export async function hashPassword(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('');
}

export async function createDemoStore(): Promise<DemoStore> {
  return {
    adminData: structuredClone({
      users: [],
      courses,
      modules,
      lessons,
      vocabulary,
      'learning-contents': contents,
    }),
    adminAssessments: createAdminAssessments(),
    users: {
      [demoId(901)]: {
        profile: {
          userId: demoId(901),
          fullName: 'Quản trị viên',
          email: 'admin.demo@example.com',
          role: 'ADMIN',
          status: 'ACTIVE',
        },
        passwordHash: await hashPassword(DEMO_PASSWORD),
      },
      [demoId(900)]: {
        profile: {
          userId: demoId(900),
          fullName: 'Hưng',
          email: DEMO_EMAIL,
          role: 'LEARNER',
          status: 'ACTIVE',
        },
        passwordHash: await hashPassword(DEMO_PASSWORD),
      },
    },
    currentUserId: null,
    csrfToken: crypto.randomUUID(),
    setups: {
      [demoId(900)]: {
        courseId: demoId(1),
        levelId: demoId(11),
        updatedAt: new Date().toISOString(),
      },
    },
    saved: {},
    attempts: {},
    results: {},
    idempotency: {},
    history: {},
    completed: {},
  };
}

export async function createBrowserDemoStore(): Promise<DemoStore> {
  const store = await createDemoStore();
  store.seedVersion = DEMO_SEED_VERSION;
  const now = Date.now();
  const hoursAgo = (hours: number) => new Date(now - hours * 3600_000).toISOString();
  const learnerPasswordHash = await hashPassword(DEMO_PASSWORD);

  // Additional sample learners (ACTIVE + BLOCKED) so /admin/users and /admin/statistics are realistic.
  const extraLearners: Array<{
    id: number;
    fullName: string;
    email: string;
    status: 'ACTIVE' | 'BLOCKED';
    courseId: string;
    levelId: string;
    completed: string[];
  }> = [
    {
      id: 902,
      fullName: 'Nguyễn Minh Anh',
      email: 'minhanh.demo@example.com',
      status: 'ACTIVE',
      courseId: demoId(1),
      levelId: demoId(12),
      completed: [demoId(201), demoId(202)],
    },
    {
      id: 903,
      fullName: 'Trần Quốc Bảo',
      email: 'quocbao.demo@example.com',
      status: 'ACTIVE',
      courseId: demoId(2),
      levelId: demoId(22),
      completed: [demoId(203), demoId(204)],
    },
    {
      id: 904,
      fullName: 'Lê Thu Hà',
      email: 'thuha.demo@example.com',
      status: 'ACTIVE',
      courseId: demoId(3),
      levelId: demoId(31),
      completed: [demoId(206)],
    },
    {
      id: 905,
      fullName: 'Phạm Gia Huy',
      email: 'giahuy.demo@example.com',
      status: 'BLOCKED',
      courseId: demoId(2),
      levelId: demoId(21),
      completed: [],
    },
  ];
  for (const item of extraLearners) {
    const userId = demoId(item.id);
    store.users[userId] = {
      profile: {
        userId,
        fullName: item.fullName,
        email: item.email,
        role: 'LEARNER',
        status: item.status,
      },
      passwordHash: learnerPasswordHash,
    };
    store.setups[userId] = {
      courseId: item.courseId,
      levelId: item.levelId,
      updatedAt: hoursAgo(48),
    };
    if (item.completed.length) {
      store.completed[userId] = [...item.completed];
    }
  }

  // Admin-only draft records so admin tables demonstrate both "Đã xuất bản" / "Sẵn sàng" and "Bản nháp".
  (store.adminData.courses as Schema<'Course'>[]).push({
    courseId: demoId(4),
    name: 'Luyện phát âm IPA cơ bản',
    published: false,
  });
  (store.adminData.modules as Schema<'Module'>[]).push({
    moduleId: demoId(105),
    courseId: demoId(4),
    title: 'Nguyên âm đơn & đôi',
    orderNo: 1,
    published: false,
  });
  (store.adminData.lessons as Schema<'Lesson'>[]).push({
    lessonId: demoId(208),
    moduleId: demoId(104),
    courseId: demoId(3),
    title: 'Small Talk Before Meetings',
    content: 'Bản nháp nội dung trò chuyện ngắn trước giờ họp.',
    orderNo: 3,
    published: false,
  });
  store.adminAssessments.push({
    assessmentId: demoId(514),
    type: 'QUIZ',
    courseId: demoId(4),
    lessonId: null,
    title: 'Quiz — Phát âm IPA (Bản nháp)',
    timeLimitSeconds: 900,
    ready: false,
    questionCount: 0,
    questions: [],
  });

  // Seed Hung (demoId(900)) with 50% lesson completion and 8 saved Flashcard words.
  const hungId = demoId(900);
  store.completed[hungId] = [demoId(201)];
  const savedWordIds = [301, 302, 304, 303, 306, 308, 310, 312];
  store.saved[hungId] = savedWordIds.flatMap((num, idx): Schema<'SavedVocabulary'>[] => {
    const word = vocabulary.find((v) => v.vocabularyId === demoId(num));
    if (!word) return [];
    return [
      {
        vocabularyId: word.vocabularyId,
        addedAt: hoursAgo(idx + 3),
        availability: 'AVAILABLE',
        content: {
          word: word.word,
          meaning: word.meaning,
          example: word.example,
          phonetic: word.phonetic,
        },
      },
    ];
  });

  function addSeededResult(params: {
    userId: string;
    seedIndex: number;
    assessmentId: string;
    assessmentType: Schema<'Assessment'>['type'];
    courseId: string;
    levelIdAtStart: string;
    lessonId: string | null;
    earnedPoints: number;
    maxPoints: number;
    hoursOld: number;
    recordHistory?: boolean;
  }) {
    const resultId = demoId(800 + params.seedIndex);
    const submissionId = demoId(850 + params.seedIndex);
    const completedAt = hoursAgo(params.hoursOld);
    const scorePercent = Math.round((params.earnedPoints / params.maxPoints) * 100);
    const result: Schema<'Result'> = {
      resultId,
      submissionId,
      assessmentId: params.assessmentId,
      assessmentType: params.assessmentType,
      courseId: params.courseId,
      levelIdAtStart: params.levelIdAtStart,
      lessonId: params.lessonId,
      status: 'SUBMITTED',
      earnedPoints: params.earnedPoints,
      maxPoints: params.maxPoints,
      scorePercent,
      completedAt,
      progressSync: 'EVENTUAL',
    };
    store.results[resultId] = { userId: params.userId, data: result };
    if (params.recordHistory) {
      (store.history[params.userId] ||= []).push({
        historyId: demoId(880 + params.seedIndex),
        assessmentId: params.assessmentId,
        assessmentType: params.assessmentType,
        submissionId,
        resultId,
        courseId: params.courseId,
        levelIdAtStart: params.levelIdAtStart,
        lessonId: params.lessonId,
        earnedPoints: params.earnedPoints,
        maxPoints: params.maxPoints,
        scorePercent,
        completedAt,
      });
    }
  }

  // 4 completed results/history rows for Hung (newest first)
  addSeededResult({
    userId: hungId,
    seedIndex: 1,
    assessmentId: demoId(510),
    assessmentType: 'QUIZ',
    courseId: demoId(1),
    levelIdAtStart: demoId(11),
    lessonId: null,
    earnedPoints: 2,
    maxPoints: 2,
    hoursOld: 2,
    recordHistory: true,
  });
  addSeededResult({
    userId: hungId,
    seedIndex: 2,
    assessmentId: demoId(501),
    assessmentType: 'EXERCISE',
    courseId: demoId(1),
    levelIdAtStart: demoId(11),
    lessonId: demoId(201),
    earnedPoints: 2,
    maxPoints: 2,
    hoursOld: 24,
    recordHistory: true,
  });
  addSeededResult({
    userId: hungId,
    seedIndex: 3,
    assessmentId: demoId(511),
    assessmentType: 'TEST',
    courseId: demoId(1),
    levelIdAtStart: demoId(11),
    lessonId: null,
    earnedPoints: 1,
    maxPoints: 2,
    hoursOld: 48,
    recordHistory: true,
  });
  addSeededResult({
    userId: hungId,
    seedIndex: 4,
    assessmentId: demoId(503),
    assessmentType: 'EXERCISE',
    courseId: demoId(2),
    levelIdAtStart: demoId(21),
    lessonId: demoId(203),
    earnedPoints: 2,
    maxPoints: 2,
    hoursOld: 96,
    recordHistory: true,
  });

  // Results for other learners so /admin/statistics displays meaningful metrics across all courses.
  addSeededResult({
    userId: demoId(902),
    seedIndex: 5,
    assessmentId: demoId(502),
    assessmentType: 'EXERCISE',
    courseId: demoId(1),
    levelIdAtStart: demoId(12),
    lessonId: demoId(202),
    earnedPoints: 2,
    maxPoints: 2,
    hoursOld: 30,
  });
  addSeededResult({
    userId: demoId(902),
    seedIndex: 6,
    assessmentId: demoId(511),
    assessmentType: 'TEST',
    courseId: demoId(1),
    levelIdAtStart: demoId(12),
    lessonId: null,
    earnedPoints: 2,
    maxPoints: 2,
    hoursOld: 28,
  });
  addSeededResult({
    userId: demoId(903),
    seedIndex: 7,
    assessmentId: demoId(504),
    assessmentType: 'EXERCISE',
    courseId: demoId(2),
    levelIdAtStart: demoId(22),
    lessonId: demoId(204),
    earnedPoints: 2,
    maxPoints: 2,
    hoursOld: 40,
  });
  addSeededResult({
    userId: demoId(903),
    seedIndex: 8,
    assessmentId: demoId(512),
    assessmentType: 'QUIZ',
    courseId: demoId(2),
    levelIdAtStart: demoId(22),
    lessonId: null,
    earnedPoints: 2,
    maxPoints: 2,
    hoursOld: 36,
  });
  addSeededResult({
    userId: demoId(904),
    seedIndex: 9,
    assessmentId: demoId(506),
    assessmentType: 'EXERCISE',
    courseId: demoId(3),
    levelIdAtStart: demoId(31),
    lessonId: demoId(206),
    earnedPoints: 2,
    maxPoints: 2,
    hoursOld: 18,
  });
  addSeededResult({
    userId: demoId(904),
    seedIndex: 10,
    assessmentId: demoId(513),
    assessmentType: 'QUIZ',
    courseId: demoId(3),
    levelIdAtStart: demoId(31),
    lessonId: null,
    earnedPoints: 1,
    maxPoints: 2,
    hoursOld: 16,
  });

  return store;
}
