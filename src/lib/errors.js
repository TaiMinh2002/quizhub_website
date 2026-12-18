const messages = {
  MEDIA_UNAVAILABLE: 'Kho tệp câu hỏi chưa được cấu hình.',
  MEDIA_RESERVATION_EXPIRED: 'Yêu cầu tải tệp đã hết hạn. Hãy chọn tệp lại.',
  MEDIA_UPLOAD_REQUIRED: 'Tệp phải được tải lên hoàn chỉnh trước khi đính kèm.',
  MEDIA_IN_USE: 'Tệp đang được sử dụng hoặc chưa xóa xong.',
  MEDIA_WAIT_UPLOAD:
    'Tệp còn trong thời gian tải lên. Hãy thử xóa sau khi yêu cầu hết hạn.',
  INVALID_QUIZ_SAMPLE:
    'Số câu rút phải nằm trong tổng số câu của đề và đề không có nhóm đọc hiểu.',
  COLLECTION_NAME_EXISTS: 'Tên bộ sưu tập đã được sử dụng.',
  LIVE_QUIZ_UNAVAILABLE: 'Hãy chọn đề trắc nghiệm đã xuất bản của bạn đang mở.',
  LIVE_ROOM_LIMIT:
    'Đã đạt giới hạn phòng. Hãy kết thúc phòng đang mở hoặc thử lại sau.',
  LIVE_ROOM_STARTED:
    'Phòng đã bắt đầu. Chỉ người đã tham gia mới vào lại được.',
  LIVE_ROOM_FULL: 'Phòng đã đủ 30 người chơi.',
  LIVE_ROOM_EMPTY: 'Cần ít nhất một người chơi trước khi bắt đầu.',
  LIVE_ROUND_CHANGED: 'Trạng thái phòng đã thay đổi. Hãy thử lại.',
  LIVE_RANKING_PENDING:
    'Đang chốt điểm câu vừa đóng. Vui lòng chờ bảng xếp hạng.',
  LIVE_RECEIPT_INVALID:
    'Không xác minh được thời điểm gửi. Hãy thử lại nếu câu vẫn còn giờ.',
  LIVE_RECEIPT_EXPIRED:
    'Yêu cầu gửi mất quá lâu. Hãy thử lại nếu câu vẫn còn giờ.',
  LIVE_RECEIPT_UNAVAILABLE: 'Tạm thời chưa gửi được câu trả lời.',
  LIVE_ROUND_CLOSED: 'Câu hiện tại đã đóng hoặc hết giờ.',
  LIVE_ANSWER_LOCKED: 'Bạn đã gửi câu trả lời cho câu này.',
  FLASHCARD_NOT_DUE: 'Thẻ này chưa đến lịch ôn.',
  CONTENT_DELETED:
    'Người viết đã xóa nội dung; không thể khôi phục bằng moderation.',
  CLASS_ARCHIVED: 'Lớp đã lưu trữ, không thể ghi thay đổi mới.',
  CLASS_MEMBER_REMOVED:
    'Bạn đã bị loại khỏi lớp. Giáo viên cần khôi phục; mã không cấp lại quyền.',
  INVALID_CLASS_MEMBERS:
    'Chọn 1–50 thành viên đang hoạt động trong lớp, không trùng người.',
  ASSIGNMENT_CLOSED:
    'Bài được giao đã đóng, bị hủy hoặc lớp đã lưu trữ; không mở lượt mới.',
  IMMUTABLE_ASSIGNMENT:
    'Version và lịch của bài đã giao được giữ cố định; hãy tạo bài mới.',
  IMPORT_BATCH_CONFLICT:
    'Batch ID này đã được dùng cho nội dung khác. Hãy giữ payload cũ để thử lại.',
  INSUFFICIENT_QUESTIONS: 'Ngân hàng chưa đủ câu theo các độ khó đã chọn.',
  REVIEW_NOT_ELIGIBLE:
    'Chỉ người đã hoàn thành bài và không phải tác giả mới được đánh giá.',

  EXAM_INTEGRITY_ERROR:
    'Chưa thể chốt bài do dữ liệu đề không nhất quán. Vui lòng liên hệ quản trị viên.',
  QUIZ_NOT_PUBLISHED: 'Đề chưa được xuất bản hoặc không còn cho phép bắt đầu.',
  QUIZ_NOT_OPEN: 'Chưa đến thời gian mở đề.',
  QUIZ_CLOSED: 'Đề đã đóng.',
  ATTEMPT_LIMIT_REACHED: 'Bạn đã sử dụng hết số lượt của đề này.',
  ATTEMPT_EXPIRED: 'Bài đã hết giờ. Chỉ đáp án server nhận đúng hạn được tính.',
  ATTEMPT_FINALIZED: 'Bài đã được chốt và không thể sửa.',
  ATTEMPT_REVOKED:
    'Quyền làm bài đã bị thu hồi; bài được chốt từ đáp án đã lưu.',
  INVALID_ATTEMPT_ITEM: 'Câu trả lời không thuộc lượt thi này.',
  REQUEST_ID_REUSED: 'Yêu cầu mở bài không khớp đề thi. Hãy tải lại trang.',
  ASSIGNMENT_NOT_SUPPORTED: 'Luồng bài được giao trong lớp chưa được mở.',

  REVISION_CONFLICT:
    'Dữ liệu đã được sửa ở nơi khác. Giữ bản local hoặc tải lại từ server trước khi lưu tiếp.',
  SOURCE_ARCHIVED:
    'Có nguồn đã lưu trữ hoặc bị ẩn; hãy thay bằng nguồn đang hoạt động.',
  INVALID_SUBJECT: 'Môn học không tồn tại hoặc đã ngừng hoạt động.',
  INVALID_TOPIC: 'Chủ đề phải đang hoạt động và thuộc đúng môn học.',
  INVALID_GROUP: 'Nhóm đọc hiểu phải đang hoạt động và thuộc ngân hàng này.',
  SUBJECT_MISMATCH: 'Câu hỏi và đề thi phải cùng môn học.',
  GROUP_NOT_CONTIGUOUS: 'Các câu cùng nhóm đọc hiểu phải được đặt liền nhau.',
  EMPTY_QUIZ: 'Đề cần từ 1 đến 100 câu hỏi để xuất bản.',
  QUOTA_EXCEEDED: 'Đã đạt giới hạn dữ liệu dành cho tài khoản.',
  PAYLOAD_TOO_LARGE: 'Nội dung đề vượt giới hạn dung lượng. Vui lòng rút gọn.',
  QUIZ_NOT_UNLISTED:
    'Chỉ đề đã xuất bản ở chế độ chia sẻ bằng mã mới có thể tạo mã.',
  INVALID_OR_EXPIRED_CODE:
    'Mã không hợp lệ, hết hạn hoặc không còn được cấp quyền.',
  RATE_LIMITED: 'Bạn đã thử quá nhiều lần. Vui lòng chờ trước khi thử lại.',
  CODE_GENERATION_FAILED: 'Chưa tạo được mã. Vui lòng thử lại.',

  AUTH_REQUIRED: 'Vui lòng đăng nhập để tiếp tục.',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
  ACCOUNT_SUSPENDED:
    'Tài khoản đã bị tạm khóa. Bạn vẫn có thể xem nội dung công khai.',
  PROFILE_MISSING:
    'Chưa tìm thấy hồ sơ. Vui lòng liên hệ quản trị viên để kiểm tra thiết lập.',
  SPEAKING_PRACTICE_ONLY: 'Hãy mở màn hình luyện nói từ trang của đề.',
  VALIDATION_ERROR: 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.',
  SELF_ACCESS_CHANGE: 'Bạn không thể tự hạ quyền hoặc khóa tài khoản của mình.',
  LAST_ADMIN: 'Hệ thống phải có ít nhất một quản trị viên đang hoạt động.',
  SLUG_ALREADY_EXISTS: 'Đường dẫn này đã được sử dụng.',
  INVALID_PARENT: 'Danh mục cha không hợp lệ.',
  TOPIC_CYCLE: 'Chủ đề không được tạo thành vòng lặp.',
  TOPIC_SUBJECT_MISMATCH: 'Chủ đề cha và con phải cùng môn học.',
  NOT_FOUND: 'Không tìm thấy dữ liệu.',
}
export function errorMessage(error) {
  const authMessages = {
    signup_disabled: 'Đăng ký đang tạm đóng. Vui lòng thử lại sau.',
    email_address_invalid: 'Địa chỉ email không hợp lệ.',
    email_address_not_authorized:
      'Chưa thể gửi email xác nhận đến địa chỉ này. Vui lòng liên hệ hỗ trợ.',
    weak_password:
      'Mật khẩu chưa đáp ứng yêu cầu bảo mật. Hãy dùng mật khẩu dài và khó đoán hơn.',
    same_password: 'Hãy chọn mật khẩu mới khác mật khẩu hiện tại.',
    reauthentication_needed:
      'Hãy yêu cầu mã xác minh qua email để đổi mật khẩu.',
    reauth_nonce_missing: 'Hãy yêu cầu mã xác minh qua email để đổi mật khẩu.',
    reauthentication_not_valid: 'Mã xác minh không đúng hoặc đã hết hạn.',
    otp_expired: 'Mã xác minh đã hết hạn. Hãy yêu cầu mã mới.',
    session_not_found: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    user_already_exists:
      'Không thể đăng ký với thông tin này. Hãy thử đăng nhập hoặc liên hệ hỗ trợ.',
    over_email_send_rate_limit:
      'Đã đạt giới hạn gửi email. Vui lòng chờ trước khi thử lại.',
    invalid_credentials: 'Email hoặc mật khẩu không đúng.',
    email_not_confirmed: 'Vui lòng xác nhận email trước khi đăng nhập.',
    email_provider_disabled:
      'Đăng nhập email chưa được bật. Vui lòng liên hệ quản trị viên.',
    user_banned: 'Tài khoản đã bị tạm khóa.',
    over_request_rate_limit:
      'Bạn đã thử quá nhiều lần. Vui lòng chờ trước khi thử lại.',
  }
  return (
    authMessages[error?.code] ||
    messages[error?.message] ||
    'Không thể thực hiện thao tác. Vui lòng thử lại hoặc kiểm tra kết nối.'
  )
}
