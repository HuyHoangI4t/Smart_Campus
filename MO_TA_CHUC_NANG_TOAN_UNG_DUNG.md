# Mô tả chức năng toàn ứng dụng Smart Campus

## 1. Tổng quan

Smart Campus là ứng dụng hỗ trợ sinh viên Đại học Tây Nguyên tra cứu thông tin học tập, tìm đường trong khuôn viên và gửi yêu cầu hỗ trợ. Hệ thống gồm ba phần:

- **Ứng dụng di động** cho sinh viên và khách tham quan, xây dựng bằng React Native/Expo.
- **Trang quản trị web** cho cán bộ quản trị, dùng để theo dõi và cập nhật dữ liệu vận hành.
- **Backend API** kết nối ứng dụng với cơ sở dữ liệu, cung cấp dữ liệu và phát sự kiện thời gian thực.

Ứng dụng di động có thể sử dụng một số nội dung công khai ở chế độ khách. Các chức năng gắn với dữ liệu cá nhân hoặc cần gửi yêu cầu, chẳng hạn bảng điểm, chỉnh sửa hồ sơ, phản hồi và SOS, yêu cầu đăng nhập.

## 2. Chức năng dành cho sinh viên

### 2.1. Đăng ký, đăng nhập và tài khoản

- Đăng nhập bằng mã số sinh viên và mật khẩu.
- Đăng ký tài khoản theo quy trình gửi và xác minh mã OTP qua email sinh viên.
- Khôi phục mật khẩu bằng OTP và đặt mật khẩu mới.
- Đổi mật khẩu, xem và cập nhật hồ sơ cá nhân.
- Đăng xuất khỏi tài khoản.
- Hỗ trợ vào ứng dụng ở chế độ khách để xem các nội dung phù hợp mà không cần đăng nhập.

### 2.2. Trang chủ

Trang chủ tổng hợp thông tin cần xem nhanh:

- Thông tin sinh viên và lối tắt đến các chức năng thường dùng.
- Lớp học tiếp theo trong ngày, trạng thái lớp và thời gian còn lại trước giờ học.
- Tóm tắt điểm trung bình tích lũy (GPA).
- Thông báo của trường, tin tức và thông báo dành cho sinh viên.
- Cảnh báo hoặc thông tin nổi bật được hiển thị trên trang chủ.

Người dùng có thể làm mới dữ liệu; bài viết có thể mở để xem nội dung chi tiết và tài liệu đính kèm.

### 2.3. Thời khóa biểu

- Xem lịch theo tuần và theo ngày; chuyển giữa các tuần để tra cứu.
- Xem thông tin môn học, thời gian, phòng học và giảng viên khi có dữ liệu.
- Mở hướng dẫn đến tòa nhà/phòng học trên bản đồ.
- Tạo, chỉnh sửa và xóa lịch học thủ công, ví dụ lịch học bù, thực hành hoặc kiểm tra.
- Xem dữ liệu đã lưu khi mạng không khả dụng; các thao tác lịch có cơ chế ghi nhận để đồng bộ lại.
- Cập nhật dữ liệu lịch học dùng cho widget trên thiết bị được hỗ trợ.

### 2.4. Bản đồ khuôn viên và tìm đường

- Xem bản đồ khuôn viên, địa điểm và các tòa nhà.
- Tìm địa điểm hoặc tra cứu tòa nhà từ thông tin phòng học.
- Chọn điểm đi và điểm đến để tìm tuyến đi bộ trong khuôn viên.
- Xem khoảng cách, thông tin tuyến và vị trí hiện tại khi người dùng cấp quyền GPS.
- Hỗ trợ các điều khiển bản đồ như lớp bản đồ, định vị và la bàn trên thiết bị tương thích.
- Chọn vị trí mẫu hoặc sử dụng danh sách địa điểm khi không cấp quyền vị trí.

### 2.5. Kết quả học tập và mục tiêu GPA

- Xem kết quả học tập theo học phần và học kỳ.
- Xem điểm thành phần khi dữ liệu có sẵn, số tín chỉ và điểm tổng kết.
- Xem thống kê GPA theo học kỳ và tích lũy.
- Mở chi tiết học phần.
- Đặt mục tiêu GPA và mô phỏng kế hoạch điểm cần đạt dựa trên số tín chỉ còn lại.
- Lưu dữ liệu đã tải để hỗ trợ tra cứu khi ngoại tuyến; cập nhật widget điểm trên thiết bị được hỗ trợ.

### 2.6. Tin tức và thông báo

- Xem danh sách tin tức và thông báo sinh viên được tổng hợp từ nguồn thông tin của trường.
- Lọc/tra cứu theo nhóm nội dung như tin tức và thông báo.
- Đọc nội dung bài viết chi tiết, mở liên kết nguồn và tải tệp đính kèm nếu có.
- Nhận các thông báo do hệ thống/trang quản trị phát hành.

### 2.7. Trợ lý trò chuyện

- Gửi câu hỏi cho trợ lý Smart Campus và xem các câu hỏi gợi ý.
- Nhận câu trả lời có thể dựa trên ngữ cảnh sinh viên và nội dung của hệ thống.
- Mở nhanh các khu vực liên quan như lịch học, điểm, bản đồ, tin tức, hồ sơ, cài đặt, phản hồi hoặc SOS từ hành động gợi ý của trợ lý.
- Mở bài viết được đề xuất ngay trong cuộc trò chuyện.

### 2.8. SOS và liên hệ khẩn cấp

- Chọn loại sự cố, nhập vị trí/mô tả và gửi tín hiệu SOS.
- Sử dụng vị trí GPS hiện tại nếu được cấp quyền.
- Xem danh sách số liên hệ khẩn cấp như bảo vệ, y tế và các đầu mối hỗ trợ.
- Nhận cập nhật trạng thái xử lý SOS theo thời gian thực khi có kết nối.
- Có thể dùng widget SOS trên thiết bị được hỗ trợ để truy cập nhanh.

### 2.9. Gửi phản hồi

- Gửi ý kiến theo danh mục, nhập tiêu đề/nội dung và đánh giá mức độ hài lòng.
- Xem lịch sử phản hồi đã gửi và trạng thái xử lý.
- Nhận cập nhật khi phản hồi được thay đổi trạng thái.

### 2.10. Hồ sơ, cài đặt và tiện ích thiết bị

- Xem/cập nhật thông tin hồ sơ và ảnh đại diện.
- Tùy chỉnh giao diện sáng/tối, màu nhấn, phản hồi rung và tùy chọn thông báo.
- Cấu hình một số tùy chọn bản đồ như lớp bản đồ mặc định và la bàn.
- Kiểm tra thông báo thử nghiệm, đồng bộ widget và xóa dữ liệu bộ nhớ đệm.
- Xem các nội dung điều khoản và quyền riêng tư trong ứng dụng.

## 3. Chức năng dành cho quản trị viên

Trang quản trị web yêu cầu tài khoản có quyền quản trị. Các nhóm chức năng hiện có:

### 3.1. Tổng quan vận hành

- Xem thống kê về tài khoản, thông báo, phản hồi và SOS.
- Theo dõi dữ liệu tổng quan và các hoạt động gần đây trên dashboard.
- Chuyển nhanh đến khu vực cần xử lý.

### 3.2. Quản lý tài khoản và sinh viên

- Tìm kiếm và xem danh sách tài khoản.
- Tạo tài khoản mới; cập nhật thông tin, vai trò và mật khẩu.
- Xóa tài khoản khi cần.

### 3.3. Quản lý bản đồ và tuyến đường

- Xem, tìm kiếm và cập nhật địa điểm trong khuôn viên.
- Thêm, chỉnh sửa hoặc xóa địa điểm và tọa độ.
- Vẽ, chỉnh sửa và quản lý các tuyến đường nội bộ.
- Khôi phục dữ liệu địa điểm hoặc mạng lưới đường mặc định khi cần.

### 3.4. Giám sát và xử lý SOS

- Xem các cảnh báo SOS trên bản đồ cùng thông tin liên quan.
- Nhận cảnh báo mới qua kết nối thời gian thực khi hệ thống kết nối.
- Đánh dấu cảnh báo đã xử lý hoặc xóa cảnh báo.
- Theo dõi số lượng cảnh báo chưa xử lý.

### 3.5. Quản lý thông báo

- Tạo, chỉnh sửa, xem và xóa thông báo phát hành tới ứng dụng.
- Quản lý tiêu đề, nội dung, loại thông báo và đơn vị gửi.

### 3.6. Quản lý phản hồi

- Xem danh sách phản hồi của sinh viên và mở chi tiết.
- Cập nhật trạng thái xử lý, đánh dấu đã giải quyết hoặc mở lại.
- Xóa phản hồi khi cần.

## 4. Chức năng của backend và các dịch vụ dùng chung

- Cung cấp API cho xác thực, hồ sơ, thời khóa biểu, điểm, bản đồ, tin tức, thông báo, phản hồi, SOS, chatbot và quản trị.
- Lưu trữ dữ liệu nghiệp vụ trong cơ sở dữ liệu MySQL.
- Phát một số sự kiện cần cập nhật nhanh, như SOS và thay đổi trạng thái, qua Socket.IO.
- Tập hợp tin tức/thông báo từ nguồn trường và cung cấp nội dung bài viết, hình ảnh hoặc tệp đính kèm cho ứng dụng.
- Hỗ trợ đồng bộ dữ liệu học tập theo các tiến trình của backend.
- Cung cấp trạng thái hoạt động và tài liệu API để phục vụ kiểm tra/tích hợp.

## 5. Luồng sử dụng tiêu biểu

### Sinh viên tra cứu lớp học

1. Đăng nhập và mở trang chủ hoặc thời khóa biểu.
2. Ứng dụng tải lịch học, hiển thị lớp kế tiếp và thời gian bắt đầu.
3. Sinh viên chọn chức năng chỉ đường để mở bản đồ đến tòa nhà/phòng học.

### Sinh viên gửi SOS

1. Mở SOS, chọn loại sự cố và nhập mô tả.
2. Cho phép ứng dụng lấy vị trí hiện tại hoặc nhập vị trí phù hợp.
3. Gửi cảnh báo; hệ thống lưu yêu cầu và thông báo cho trang quản trị.
4. Sinh viên nhận cập nhật khi trạng thái xử lý thay đổi.

### Cán bộ xử lý phản hồi

1. Đăng nhập trang quản trị và mở mục phản hồi.
2. Xem nội dung, cập nhật trạng thái xử lý.
3. Ứng dụng sinh viên hiển thị trạng thái mới trong lịch sử phản hồi.

## 6. Thành phần mã nguồn liên quan

- Ứng dụng di động: [`frontend/app`](./frontend/app), [`frontend/src/features`](./frontend/src/features).
- Trang quản trị: [`admin/src`](./admin/src).
- API và dịch vụ backend: [`backend/src/routes`](./backend/src/routes), [`backend/src/controllers`](./backend/src/controllers), [`backend/src/services`](./backend/src/services).
- Tài liệu kiến trúc và kỹ thuật chi tiết: [`TAI_LIEU_KIEN_TRUC_HE_THONG.md`](./TAI_LIEU_KIEN_TRUC_HE_THONG.md).

