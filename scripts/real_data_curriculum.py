"""Original practice recipes. Textbook passages are loaded from reviewed local files."""

# Three independent grammar examples per lesson; each produces an MC and a grammar judgment.
GRAMMAR = [
 ('Countable nouns', 'Danh từ đếm được số nhiều thường thêm -s; một số có dạng bất quy tắc.', [
  ('There are three ___ on the desk.', 'reports', 'report|reporting|reported'),
  ('Two ___ attended the workshop.', 'women', 'woman|womans|womens'),
  ('We ordered five ___ for the office.', 'chairs', 'chair|chairing|chaired')]),
 ('Personal pronouns', 'Đại từ chủ ngữ đứng trước động từ; đại từ tân ngữ theo sau động từ hoặc giới từ.', [
  ('___ is our new manager.', 'She', 'Her|Hers|Herself'),
  ('Please send the file to ___.', 'me', 'I|my|mine'),
  ('The clients said ___ would arrive early.', 'they', 'them|their|theirs')]),
 ('Possessives', 'Tính từ sở hữu đứng trước danh từ; đại từ sở hữu thay thế cả cụm danh từ.', [
  ('This is ___ desk.', 'my', 'mine|me|I'),
  ('The blue folder is ___.', 'hers', 'her|she|herself'),
  ('Please check ___ reservations.', 'your', 'yours|you|yourself')]),
 ('Adjectives', 'Tính từ bổ nghĩa cho danh từ và có thể đứng sau động từ liên kết.', [
  ('We need a ___ solution.', 'practical', 'practically|practice|practices'),
  ('The instructions are ___.', 'clear', 'clearly|clarity|clearance'),
  ('It was a ___ meeting.', 'productive', 'productively|production|produce')]),
 ('Adverbs', 'Trạng từ bổ nghĩa cho động từ, tính từ hoặc trạng từ khác.', [
  ('Please drive ___.', 'carefully', 'careful|care|carefulness'),
  ('The team worked ___.', 'efficiently', 'efficient|efficiency|efficiencies'),
  ('She spoke ___ during the presentation.', 'confidently', 'confident|confidence|confidences')]),
 ('Subject-verb agreement', 'Động từ hiện tại đơn chia theo chủ ngữ; danh từ số ít thường đi với động từ thêm -s.', [
  ('The manager ___ every report.', 'checks', 'check|checking|to check'),
  ('Our employees ___ flexible hours.', 'work', 'works|working|to work'),
  ('Each applicant ___ an interview.', 'has', 'have|having|to have')]),
 ('Present simple', 'Hiện tại đơn diễn tả thói quen và lịch trình thường xuyên.', [
  ('The store ___ at nine every morning.', 'opens', 'opening|open|to open'),
  ('We ___ deliveries on Sundays.', 'do not accept', 'does not accept|not accepts|not accepting'),
  ('___ she work in accounting?', 'Does', 'Do|Doing|Done')]),
 ('Past simple', 'Quá khứ đơn dùng cho sự việc đã kết thúc ở một thời điểm quá khứ.', [
  ('They ___ the contract yesterday.', 'signed', 'sign|signing|to sign'),
  ('She ___ to the branch last Monday.', 'went', 'go|gone|going'),
  ('We did not ___ the invoice.', 'receive', 'received|receiving|receives')]),
 ('Present perfect', 'Hiện tại hoàn thành dùng have/has và quá khứ phân từ.', [
  ('She has ___ the application.', 'submitted', 'submit|submitting|submits'),
  ('We have ___ here since May.', 'worked', 'work|working|works'),
  ('They have not ___ the shipment yet.', 'received', 'receive|receiving|receives')]),
 ('Passive voice', 'Câu bị động dùng be và quá khứ phân từ; chủ ngữ nhận tác động.', [
  ('The report was ___ yesterday.', 'completed', 'complete|completing|completes'),
  ('These products are ___ locally.', 'made', 'make|making|makes'),
  ('The meeting will be ___ online.', 'held', 'hold|holding|holds')]),
 ('Infinitives', 'Sau decide, plan và agree dùng to-infinitive.', [
  ('We decided ___ a new office.', 'to open', 'opening|opened|opens'),
  ('She plans ___ the conference.', 'to attend', 'attending|attended|attends'),
  ('They agreed ___ the proposal.', 'to review', 'reviewing|reviewed|reviews')]),
 ('Gerunds', 'Sau enjoy, avoid và finish dùng dạng V-ing.', [
  ('He enjoys ___ with clients.', 'working', 'work|to work|worked'),
  ('Please avoid ___ late.', 'arriving', 'arrive|to arrive|arrived'),
  ('She finished ___ the report.', 'writing', 'write|to write|wrote')]),
 ('Comparatives', 'So sánh hơn dùng -er hoặc more; than nối hai đối tượng so sánh.', [
  ('This room is ___ than the old one.', 'larger', 'largest|large|largely'),
  ('The new system is ___ efficient than before.', 'more', 'most|much|many'),
  ('This route is ___ than the other route.', 'shorter', 'shortest|short|shortly')]),
 ('Prepositions', 'Dùng at cho giờ, on cho ngày và in cho tháng.', [
  ('The meeting starts ___ nine o’clock.', 'at', 'on|in|by means of'),
  ('The workshop is ___ Monday.', 'on', 'at|in|into'),
  ('The annual conference is ___ June.', 'in', 'on|at|onto')]),
 ('Conjunctions', 'Liên từ diễn đạt nguyên nhân, tương phản hoặc điều kiện.', [
  ('We stayed inside ___ it was raining.', 'because', 'despite|during|because of'),
  ('___ the rain, the event continued.', 'Despite', 'Although|Because|While'),
  ('You can join ___ you register first.', 'if', 'despite|during|because of')]),
 ('Relative clauses', 'Who chỉ người, which chỉ vật, whose biểu thị sở hữu trong mệnh đề quan hệ.', [
  ('The colleague ___ helped me is here.', 'who', 'which|whose|where'),
  ('The printer, ___ is new, works well.', 'which', 'who|whose|where'),
  ('The employee ___ office is upstairs called.', 'whose', 'who|which|where')]),
]

# Original Vietnamese glosses and examples; entries are lesson-local so repeat study is explicit.
GLOSSARY = '''
appointment|cuộc hẹn|Please confirm your appointment.
application|đơn ứng tuyển|Please submit your application online.
candidate|ứng viên|Each candidate will receive an email.
interview|cuộc phỏng vấn|The interview starts at ten.
position|vị trí công việc|The position requires experience.
resume|sơ yếu lý lịch|Please attach your resume.
reference|người hoặc thư giới thiệu|The employer requested a reference.
requirement|yêu cầu|Experience is an important requirement.
employee|nhân viên|Every employee received a handbook.
supervisor|người giám sát|Ask your supervisor for assistance.
meeting|cuộc họp|The meeting will begin shortly.
schedule|lịch trình|Please review the updated schedule.
session|buổi học hoặc phiên họp|The afternoon session is full.
training|hoạt động đào tạo|The company provides training.
presentation|bài thuyết trình|Her presentation was clear.
report|báo cáo|Please read the monthly report.
document|tài liệu|Save a copy of the document.
manual|sổ tay hướng dẫn|The manual explains the process.
department|phòng ban|Contact the sales department.
manager|người quản lý|The manager approved the request.
order|đơn đặt hàng|Your order will arrive tomorrow.
invoice|hóa đơn thanh toán|The invoice includes a discount.
receipt|biên lai|Keep your receipt for a refund.
refund|khoản hoàn tiền|The customer requested a refund.
discount|khoản giảm giá|We offer a discount this week.
price|giá|The price includes delivery.
purchase|việc mua hàng|Thank you for your purchase.
shipment|lô hàng|The shipment arrived on time.
supplier|nhà cung cấp|Our supplier has a new price list.
delivery|việc giao hàng|Delivery is available on weekdays.
airport|sân bay|The airport is outside the city.
flight|chuyến bay|The flight was delayed.
passenger|hành khách|Each passenger needs a ticket.
ticket|vé|Please show your ticket.
reservation|việc đặt chỗ|I would like to confirm my reservation.
departure|sự khởi hành|Check the departure time.
arrival|sự đến nơi|We are waiting for her arrival.
transportation|phương tiện vận chuyển|Public transportation is convenient.
route|tuyến đường|Choose a different route today.
delay|sự chậm trễ|We apologize for the delay.
hotel|khách sạn|The hotel overlooks the park.
reception|quầy lễ tân|Please leave the key at reception.
guest|khách|Each guest receives a welcome card.
room|phòng|The room is spacious and quiet.
service|dịch vụ|The hotel offers excellent service.
survey|khảo sát|Please complete our survey.
restaurant|nhà hàng|The restaurant closes at nine.
menu|thực đơn|Could I see the menu?
meal|bữa ăn|We enjoyed a delicious meal.
coupon|phiếu ưu đãi|Show the coupon to your server.
advertisement|quảng cáo|I saw the advertisement yesterday.
product|sản phẩm|This product is made locally.
customer|khách hàng|The customer needs assistance.
store|cửa hàng|The store opens every day.
equipment|thiết bị|Check the equipment before use.
quality|chất lượng|We regularly inspect product quality.
brand|thương hiệu|This brand is well known.
promotion|chương trình khuyến mãi hoặc sự thăng chức|The store announced a summer promotion.
sales|doanh số|Sales increased last month.
market|thị trường|The company entered a new market.
conference|hội nghị|The conference lasts two days.
event|sự kiện|The event is open to residents.
festival|lễ hội|The festival takes place in October.
admission|quyền hoặc phí vào cửa|Admission is free today.
registration|việc đăng ký|Online registration closes tonight.
participant|người tham gia|Every participant receives a badge.
badge|thẻ tên|Please wear your badge.
audience|khán giả|The audience asked several questions.
speaker|diễn giả|The speaker will arrive soon.
venue|địa điểm tổ chức|The venue can hold five hundred people.
weather|thời tiết|The weather will improve tomorrow.
forecast|dự báo|Check the weather forecast.
temperature|nhiệt độ|The temperature will drop tonight.
rainfall|lượng mưa|Heavy rainfall caused delays.
sunshine|ánh nắng|Enjoy the sunshine this weekend.
traffic|giao thông|Traffic is heavy this morning.
highway|đường cao tốc|The highway is temporarily closed.
accident|tai nạn|An accident delayed the bus.
emergency|tình huống khẩn cấp|Call this number in an emergency.
announcement|thông báo|Please listen to the announcement.
company|công ty|The company has three branches.
branch|chi nhánh|Our branch opens on Monday.
director|giám đốc|The director signed the letter.
profit|lợi nhuận|Profit increased this quarter.
investment|khoản đầu tư|The project needs more investment.
budget|ngân sách|We must stay within the budget.
contract|hợp đồng|Read the contract carefully.
policy|chính sách|Please review the new policy.
retirement|sự nghỉ hưu|Her retirement begins next month.
colleague|đồng nghiệp|My colleague will help you.
computer|máy tính|The computer needs an update.
printer|máy in|The printer is out of paper.
screen|màn hình|The screen is easy to read.
software|phần mềm|Install the latest software.
website|trang web|Visit our website for details.
password|mật khẩu|Choose a strong password.
account|tài khoản|Check your account online.
message|tin nhắn|Please leave a message.
attachment|tệp đính kèm|The attachment contains the schedule.
record|hồ sơ hoặc bản ghi|Keep a record of your payments.
property|bất động sản|The agent showed us the property.
apartment|căn hộ|The apartment has three bedrooms.
resident|cư dân|Local residents can attend for free.
neighborhood|khu dân cư|The neighborhood is quiet.
maintenance|việc bảo trì|The building needs regular maintenance.
repair|việc sửa chữa|The repair will take one day.
facility|cơ sở vật chất|The facility has modern equipment.
entrance|lối vào|Use the main entrance.
floor|tầng|The office is on the third floor.
address|địa chỉ|Please check the delivery address.
deadline|hạn chót|The deadline is next Friday.
confirmation|sự xác nhận|We will send a confirmation email.
request|yêu cầu|Your request has been approved.
assistance|sự hỗ trợ|Contact us if you need assistance.
information|thông tin|The website provides useful information.
instruction|chỉ dẫn|Follow each instruction carefully.
permission|sự cho phép|You need permission to enter.
responsibility|trách nhiệm|Safety is everyone's responsibility.
opportunity|cơ hội|This is a good learning opportunity.
experience|kinh nghiệm|She has five years of experience.
'''

# Extracted statements remain outside Git; these short factual anchors are original annotations.
LISTENING_FACTS = [
 ('Bus stop and presentation', [('Where is the bus going?', 'City Hall', 'The airport|The zoo|The library'), ('How long has the man waited?', 'More than ten minutes', 'Two hours|One minute|All day'), ('When will they discuss the presentation again?', 'Tomorrow', 'Next year|Last week|This morning')]),
 ('Office supplies promotion', [('What is the discounted cartridge price?', '$70', '$10|$30|$100'), ('How many cartridges does the man order?', 'Two', 'One|Three|Ten'), ('When does the promotion end?', 'At the end of this week', 'Today at noon|Next month|Next year')]),
 ('Job application confirmation', [('What job was advertised?', 'Accountant', 'Pilot|Chef|Dentist'), ('How were the documents sent?', 'By mail', 'By taxi|By text message|In a video'), ('When will candidates be contacted?', 'Tuesday', 'Friday|Sunday|Saturday')]),
 ('Promotion and retirement', [('Who is retiring?', 'Jennifer', 'Tracey|Mr. Woods|The speaker'), ('Who may hear about the promotion now?', 'Family members', 'All colleagues|All clients|The press'), ('Why should the promotion stay private at work?', 'The retirement should be announced first', 'The company is closing|The job was canceled|The employee refused it')]),
 ('Returning a necktie', [('What did the man receive?', 'A necktie', 'A watch|A suitcase|A printer'), ('What does he prefer?', 'A refund', 'A second tie|A repair|A delivery'), ('What does the assistant request?', 'The receipt', 'A passport|A photograph|A contract')]),
 ('Ordering printing paper', [('How many boxes were ordered?', 'Ten', 'Two|Five|Twenty'), ('When will the shipment arrive?', 'Tomorrow', 'Yesterday|Next month|In a year'), ('What will the man review?', 'The supplier’s price list', 'A hotel survey|A restaurant menu|A train ticket')]),
 ('Renting an apartment', [('How many bedrooms are needed?', 'Three', 'One|Two|Five'), ('When does the man want to view properties?', 'This weekend', 'Last Monday|Next year|At midnight'), ('How will the list be sent?', 'By email', 'By fax|By courier|By text message')]),
 ('Business trip to Shanghai', [('Where is the man traveling?', 'Shanghai', 'Paris|Sydney|Chicago'), ('What time must he wake up?', '5 a.m.', '9 a.m.|Noon|8 p.m.'), ('Why is he traveling?', 'To sign a contract', 'To visit a zoo|To attend a wedding|To buy a car')]),
 ('Employee orientation', [('Who leads the morning sessions?', 'Marie', 'Gary|Rafael|Lucas'), ('What should employees keep wearing?', 'Name tags', 'Winter coats|Safety boots|Sunglasses'), ('When should they ask questions?', 'At the end of the session', 'Before arriving|During every sentence|Next month')]),
 ('Autumn weather', [('When will it get chilly?', 'Monday', 'Friday|Saturday|Sunday'), ('What temperature is expected?', 'Around 10 degrees Celsius', 'Around 30 degrees Celsius|Around 40 degrees Celsius|Below minus 20'), ('What should listeners take to work?', 'A jacket', 'A swimsuit|A tent|A bicycle')]),
 ('Rescheduling a meeting', [('Where is the business trip?', 'Seattle', 'London|Tokyo|Rome'), ('When will the caller return?', 'Next Monday', 'Tonight|Next Friday|In a month'), ('What meeting day is proposed?', 'Tuesday', 'Sunday|Saturday|Wednesday')]),
 ('Airport delays', [('What caused the delays?', 'Strong wind and heavy rainfall', 'A computer sale|A staff party|A sunny forecast'), ('What are passengers offered?', 'Complimentary coffee-shop coupons', 'Free hotel rooms|New suitcases|Cash refunds'), ('Where can passengers obtain the coupons?', 'The information desk on the first floor', 'The parking lot|The aircraft|The third-floor restaurant')]),
 ('Branch closure', [('Which branch will close?', 'Shanghai', 'Seattle|Paris|Bend'), ('Why is the branch closing?', 'Operating costs are too high', 'Sales are too high|Staff requested a holiday|The building is too small'), ('How have employees responded?', 'They have gone on strike', 'They have received awards|They have opened a cafe|They have taken a tour')]),
 ('Weekend sunshine', [('What weather is expected during the weekend?', 'Sunny skies', 'Heavy snow|Thick fog|A hurricane'), ('What should listeners bring outside?', 'A hat or sunglasses', 'A winter heater|A snow shovel|A raincoat only'), ('What will Anne Taylor review?', 'Books', 'Cars|Restaurants|Airlines')]),
 ('Italian restaurant advertisement', [('What food does Pasta Bistro serve?', 'Italian food', 'Spanish food|Japanese food|Mexican food'), ('How far in advance should the banquet room be booked?', 'One week', 'One hour|One year|One month'), ('Where is the restaurant?', 'Near City Hall', 'Inside the airport|At the zoo|On a ship')]),
 ('Zoo tour rules', [('Who is the guide?', 'Lucas', 'Marie|Gary|James'), ('What are visitors told not to do?', 'Feed snacks to the animals', 'Wear comfortable shoes|Bring children|Look at the lions'), ('Which animals will they see first?', 'Lions', 'Sharks|Penguins|Bears')]),
]
