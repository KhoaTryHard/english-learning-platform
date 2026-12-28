import { ApiFailure, type Schema } from '../api/client';

/** Validation messages authored by the UI, safe to display directly. */
export class UserFacingError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

const errors = new Map<string, string>([
  ['INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác.'],
  ['REGISTRATION_CONFLICT', 'Không thể tạo tài khoản. Kiểm tra email hoặc thử đăng nhập.'],
  ['CSRF_INVALID', 'Vui lòng tải lại trang rồi thử lại.'],
  ['LEARNING_SETUP_MISMATCH', 'Hãy đăng ký khóa học này trước khi làm bài.'],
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
  if (status === 429) return 'Bạn thao tác quá nhanh. Hãy chờ một lát rồi thử lại.';
  if (status >= 500) return 'Vui lòng thử lại sau ít phút.';
  return 'Vui lòng kiểm tra lại thông tin đã nhập.';
}

const labels = new Map<string, string>(
  Object.entries({
    email: 'Email',
    fullName: 'Họ tên',
    password: 'Mật khẩu',
    courseId: 'Khóa học',
    moduleId: 'Chủ đề',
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
  if (field === 'audioIds') return 'Không tìm thấy tệp nghe. Hãy chọn lại tệp.';
  if (/Thiếu|rỗng|null/.test(message)) return name + ' không được để trống.';
  if (/độ dài|quá dài/i.test(message)) return 'Kiểm tra độ dài của mục “' + name + '”.';
  return name + ' không hợp lệ.';
}

export function importIssueText(message: string, field?: string, code?: string) {
  if (code === 'TITLE_STYLE_REQUIRED' || /Tên bài cần kiểu Heading 1/.test(message))
    return 'Trong Word, chọn tên bài rồi áp dụng kiểu Tiêu đề 1 (Heading 1) hoặc Title.';
  if (code === 'INVALID' && /Dữ liệu không hợp lệ/.test(message)) {
    const limits: Record<string, number> = {
      meaning: 500,
      word: 128,
      title: 200,
      content: 20000,
      example: 1000,
      phonetic: 128,
    };
    if (field && Object.hasOwn(limits, field))
      return (
        (field === 'example' || field === 'phonetic'
          ? 'Rút ngắn nội dung'
          : 'Nhập ' + fieldLabel(field).toLocaleLowerCase('vi')) +
        ', tối đa ' +
        limits[field] +
        ' ký tự.'
      );
  }
  message = message.split(' — ').at(-1) ?? '';
  if (/Từ đã có trong (Lesson|bài học)/i.test(message))
    return 'Từ và nghĩa này đã có trong bài học. Hãy bỏ dòng trùng rồi nhập lại.';
  if (/Trùng từ\/nghĩa trong file/i.test(message))
    return 'Từ và nghĩa bị lặp trong tệp. Chỉ giữ lại một dòng.';
  const position = message.match(/Trùng tên hoặc thứ tự (\d+) trong Module/i)?.[1];
  if (position)
    return 'Kiểm tra tên bài và thứ tự ' + position + ' trong chủ đề. Một trong hai đã được dùng.';
  if (/Trùng tên hoặc thứ tự/i.test(message))
    return 'Tên hoặc thứ tự bài đã được dùng trong chủ đề. Kiểm tra lại danh sách bài học.';
  if (/Trùng tên trong file/i.test(message))
    return 'Tên bài bị lặp trong tệp. Hãy đổi tên một trong các bài.';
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
  if (/^Thiếu nghĩa$/.test(message)) return 'Thiếu nghĩa';
  if (/Không được rỗng/.test(message)) return 'Hãy điền nội dung cho mục này.';
  if (/File không có nội dung/.test(message)) return 'Tệp trống. Hãy thêm dữ liệu theo mẫu.';
  if (/Không thể đọc|Không phải/.test(message))
    return 'Không đọc được tệp. Hãy lưu lại theo đúng định dạng của tệp mẫu.';
  if (/Có dữ liệu ngoài/.test(message)) return 'Chỉ nhập dữ liệu trong bốn cột của tệp mẫu.';
  if (/Mục sai hoặc lặp/.test(message))
    return 'Dùng tiêu đề “Ngữ pháp” hoặc “Bài đọc”, mỗi mục chỉ xuất hiện một lần trong bài.';
  if (/Cần từ 1 đến 20.000/.test(message)) return 'Nhập từ 1 đến 20.000 ký tự.';
  if (/Tối đa 1000/.test(message)) return 'Mỗi tệp chỉ được chứa tối đa 1.000 dòng dữ liệu.';
  if (/Tối đa 100 bài/.test(message)) return 'Chia tệp thành các phần có tối đa 100 bài.';
  if (/Tối đa 5 MiB|giải nén quá lớn/.test(message))
    return 'Hãy chia dữ liệu thành các tệp nhỏ hơn.';
  return 'Kiểm tra lại mục này theo tệp mẫu.';
}

export function writeFailure(error: unknown, subject: string) {
  if (error instanceof ApiFailure && (error.status === 0 || error.status >= 500))
    return new UserFacingError(
      'Chưa thể xác nhận ' + subject + '. Hãy kiểm tra lại dữ liệu trước khi thử lại.',
    );
  return error;
}
