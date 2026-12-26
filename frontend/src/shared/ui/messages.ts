import { ApiFailure, type Schema } from '../api/client';

/** Validation messages authored by the UI, safe to display directly. */
export class UserFacingError extends Error {}

const errors = new Map<string, string>([
  ['INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác.'],
  ['REGISTRATION_CONFLICT', 'Không thể tạo tài khoản. Kiểm tra email hoặc thử đăng nhập.'],
  ['CSRF_INVALID', 'Vui lòng tải lại trang rồi thử lại.'],
  ['LEARNING_SETUP_MISMATCH', 'Chọn lại khóa học và trình độ phù hợp.'],
  ['DUPLICATE_SUBMISSION', 'Bài này đã được nộp. Hãy xem lại kết quả.'],
  ['READINESS_FAILED', 'Bài tập chưa sẵn sàng. Hãy kiểm tra lại câu hỏi và đáp án.'],
  ['NOT_READY', 'Cần ít nhất một câu hỏi hợp lệ.'],
  ['IMPORT_DUPLICATE', 'Dữ liệu bị trùng. Kiểm tra lại tệp trước khi nhập.'],
  ['IMPORT_VALIDATION_FAILED', 'Kiểm tra nội dung và định dạng của tệp theo mẫu.'],
  ['UNSUPPORTED_FILE_TYPE', 'Tệp không đúng định dạng. Vui lòng chọn lại.'],
  ['FILE_TOO_LARGE', 'Tệp quá lớn. Hãy chọn tệp tối đa 5 MiB.'],
]);

export function failureText(error: unknown): string {
  if (error instanceof UserFacingError) return error.message;
  if (!(error instanceof ApiFailure)) return 'Vui lòng thử lại sau ít phút.';
  const { code, status, message } = error;
  if (code === 'ASSESSMENT_NOT_READY') {
    if (message === 'At least one valid Question required')
      return 'Cần ít nhất một câu hỏi hợp lệ.';
    return 'Bài tập hoặc bài kiểm tra chưa sẵn sàng.';
  }
  if (code === 'RESOURCE_CONFLICT' && message === 'Course/lesson mismatch')
    return 'Chọn bài học thuộc khóa học này.';
  if (code === 'RESOURCE_CONFLICT' && message === 'Dữ liệu đã tồn tại')
    return 'Dữ liệu đã tồn tại. Vui lòng kiểm tra lại.';
  const specific = errors.get(code);
  if (specific) return specific;
  if (status === 0) return 'Không thể kết nối. Hãy kiểm tra mạng rồi thử lại.';
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (status === 403) return 'Tài khoản của bạn chưa có quyền thực hiện thao tác này.';
  if (status === 404) return 'Nội dung này có thể đã bị ẩn hoặc đã bị xóa.';
  if (status === 409) return 'Thông tin có thể đã thay đổi. Hãy tải lại trang và kiểm tra.';
  if (status === 429 || status >= 500) return 'Vui lòng thử lại sau ít phút.';
  return 'Vui lòng kiểm tra lại thông tin đã nhập.';
}

const labels = new Map<string, string>(
  Object.entries({
    email: 'Email',
    fullName: 'Họ tên',
    password: 'Mật khẩu',
    courseId: 'Khóa học',
    moduleId: 'Chủ đề',
    levelId: 'Trình độ',
    lessonId: 'Bài học',
    audioIds: 'Tệp nghe',
    orderNo: 'Thứ tự',
    title: 'Tiêu đề',
    name: 'Tên',
    description: 'Mô tả',
    content: 'Nội dung',
    text: 'Nội dung',
    resourceUrl: 'Đường dẫn',
    file: 'Tệp',
    type: 'Loại',
    status: 'Trạng thái',
    questionType: 'Loại câu hỏi',
    answers: 'Câu trả lời',
    optionId: 'Đáp án',
    options: 'Các lựa chọn',
    correctOptionId: 'Đáp án đúng',
    points: 'Điểm',
    timeLimitSeconds: 'Thời gian làm bài',
    word: 'Từ vựng',
    meaning: 'Nghĩa',
    example: 'Ví dụ',
    phonetic: 'Phiên âm',
    LISTENING: 'Bài nghe',
    GRAMMAR: 'Ngữ pháp',
    READING: 'Bài đọc',
  }),
);

export function fieldLabel(field: string) {
  return labels.get(field) ?? 'Nội dung';
}

export function fieldIssueText({ field, message }: Schema<'FieldError'>) {
  if (!labels.has(field)) return '';
  const name = fieldLabel(field);
  if (field === 'password') return 'Dùng mật khẩu từ 8 ký tự. Nếu quá dài, hãy rút ngắn mật khẩu.';
  if (field === 'timeLimitSeconds') return 'Nhập thời gian làm bài bằng số giây lớn hơn 0.';
  if (field === 'levelId') return 'Chọn trình độ thuộc khóa học này.';
  if (field === 'audioIds') return 'Không tìm thấy tệp nghe. Hãy chọn lại tệp.';
  if (/Thiếu|rỗng|null/.test(message)) return name + ' không được để trống.';
  if (/độ dài|quá dài/i.test(message)) return 'Kiểm tra độ dài của mục “' + name + '”.';
  return name + ' không hợp lệ.';
}

export function importIssueText(message: string) {
  if (/merged cell/i.test(message)) return 'Bỏ gộp ô trong trang tính.';
  if (/header/i.test(message)) return 'Giữ nguyên tên và thứ tự các cột theo mẫu.';
  if (/sheet VOCABULARY/i.test(message))
    return 'Chỉ giữ một trang tính có tên VOCABULARY và bỏ ẩn trang này.';
  if (/cell text/i.test(message)) return 'Nhập văn bản vào ô, không dùng công thức.';
  if (/paragraph text/i.test(message))
    return 'Chỉ dùng đoạn văn bản trong Word. Bỏ bảng và hình ảnh.';
  if (/external relationship/i.test(message)) return 'Xóa liên kết đến tài liệu bên ngoài.';
  if (/macro|embedded object/i.test(message)) return 'Bỏ macro và các đối tượng nhúng trong tệp.';
  if (/rollback/i.test(message)) return 'Chưa lưu thay đổi nào. Hãy kiểm tra lại tệp.';
  if (/OOXML|ZIP entry|DTD|định dạng import/i.test(message))
    return 'Tạo lại tệp theo mẫu và lưu mà không đặt mật khẩu.';
  if (/^Text quá dài/i.test(message)) return 'Nội dung quá dài. Vui lòng rút ngắn.';
  if (/^Thiếu text/i.test(message)) return 'Cần nhập nội dung.';
  if (
    /^(Tối đa|Không thể đọc|Không phải|Không được rỗng|Thiếu |Từ đã có|Trùng |Tên bài cần|Cần từ|Có dữ liệu ngoài|Mục sai|File không có)/i.test(
      message,
    )
  )
    return message
      .replace(/File/g, 'Tệp')
      .replace(/file/g, 'tệp')
      .replace(/Lesson/g, 'bài học')
      .replace(/Module/g, 'chủ đề');
  return 'Kiểm tra lại mục này theo tệp mẫu.';
}
