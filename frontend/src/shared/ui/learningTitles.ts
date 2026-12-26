// TOEIC lesson numbers span the whole course. orderNo restarts in each module.
const skills = ['Luyện nghe', 'Ngữ pháp', 'Đọc hiểu'];

export function lessonDisplay(lesson: { title: string; orderNo: number }) {
  const match = /^RD ([123])\.(\d{2}) - (.+)$/.exec(lesson.title);
  if (!match) return { number: lesson.orderNo, title: lesson.title, skill: undefined };
  return { number: Number(match[2]), title: match[3], skill: skills[Number(match[1]) - 1] };
}

export function moduleTitle(module: {
  title: string;
  lessons: { title: string; orderNo: number }[];
}) {
  const match = /^RD ([123])\.\d+ - (Listening|Grammar|Reading)$/.exec(module.title);
  if (!match) return module.title;
  const skill = skills[Number(match[1]) - 1];
  const lessons = module.lessons.map(lessonDisplay);
  if (!lessons.length || lessons.some((lesson) => lesson.skill !== skill)) return skill;
  const first = lessons[0].number;
  const last = lessons[lessons.length - 1].number;
  return `${skill} · Bài ${first}${last === first ? '' : `–${last}`}`;
}

export function assessmentDuration(seconds: number | null) {
  if (seconds === null) return 'Không giới hạn';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (!minutes) return rest + ' giây';
  return minutes + ' phút' + (rest ? ' ' + rest + ' giây' : '');
}

export function assessmentTitle(title: string) {
  const exercise = /^RD [123]\.(\d{2}) - (.+) - Exercise$/.exec(title);
  if (exercise) return `Bài ${Number(exercise[1])} · ${exercise[2]}`;
  const test = /^RD ([123]) - (QUIZ|TEST) (\d+)$/.exec(title);
  if (!test) return title;
  const type = test[2] === 'QUIZ' ? 'Kiểm tra nhanh' : 'Kiểm tra tổng hợp';
  return `${type} ${test[3]} · ${skills[Number(test[1]) - 1]}`;
}
