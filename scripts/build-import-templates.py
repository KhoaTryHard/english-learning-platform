"""Regenerate the admin import templates and the lesson guide.

Outputs:
  backend/services/learning-content-service/src/main/resources/templates/lessons.docx
  backend/services/learning-content-service/src/main/resources/templates/vocabulary.xlsx
  frontend/src/features/admin/assets/LessonTemplate-Guide.docx

Requires: pip install python-docx openpyxl
The lesson/vocabulary templates MUST stay importable as-is: first non-empty paragraph is
style Title, remaining paragraphs are plain text (no tables/images/links), and the workbook
has a single visible sheet VOCABULARY with header word,meaning,example,phonetic.
"""
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor
from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Font, PatternFill

ROOT = Path(__file__).resolve().parent.parent
TEMPLATES = ROOT / "backend/services/learning-content-service/src/main/resources/templates"
GUIDES = ROOT / "frontend/src/features/admin/assets"
BRAND = RGBColor(0x4F, 0x46, 0xE5)


def word():
    doc = Document()
    for name, size, color in [("Normal",11,"25334A"),("Heading 1",19,"4236BB"),("Heading 2",13,"116257"),("Title",22,"000000")]:
        style = doc.styles[name]
        style.font.name = "Calibri"
        style.font.size = Pt(size)
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_after = Pt(5)
        style.paragraph_format.space_before = Pt(0 if name=="Normal" else 10)
        for border in style.element.xpath("./w:pPr/w:pBdr"):
            border.getparent().remove(border)
    section = doc.sections[0]
    section.top_margin = section.bottom_margin = Pt(45)
    section.left_margin = section.right_margin = Pt(54)
    return doc


def lesson_template() -> None:
    doc = word()
    for title, intro, grammar, reading in [
        ("Meeting a Classmate", "Learn to introduce yourself and ask a new classmate a question.",
         "Use I am or I’m to introduce yourself. Ask What’s your name? to learn the other person’s name.",
         "I’m Linh. Today is my first day at college. A student sits next to me and smiles. “Hi, I’m Ben. What’s your name?”"),
        ("Finding the Library", "Ask for directions and describe where a building is.",
         "Use next to for two places side by side. The library is next to the café.",
         "Ben and Linh need a quiet place to study. They ask a teacher, “Where is the library?” She points across the courtyard. “It’s next to the café.”"),
    ]:
        doc.add_heading(title, 1)
        doc.add_paragraph(intro)
        doc.add_heading("Ngữ pháp", 2)
        doc.add_paragraph(grammar)
        doc.add_heading("Bài đọc", 2)
        doc.add_paragraph(reading)
    doc.save(TEMPLATES / "lessons.docx")


def vocabulary_template() -> None:
    wb = Workbook()
    ws = wb.active
    ws.title = "VOCABULARY"
    ws.append(["word", "meaning", "example", "phonetic"])
    rows = [
        ("hello", "xin chào", "Hello, my name is Lan.", "/həˈloʊ/"),
        ("goodbye", "tạm biệt", "Goodbye, see you tomorrow!", "/ˌɡʊdˈbaɪ/"),
        ("morning", "buổi sáng", "Good morning, teacher.", "/ˈmɔːrnɪŋ/"),
    ]
    for r in rows:
        ws.append(list(r))
    notes = {
        "A1": "BẮT BUỘC. Từ tiếng Anh (tối đa 128 ký tự). Mỗi dòng một từ.",
        "B1": "BẮT BUỘC. Nghĩa tiếng Việt (tối đa 500 ký tự).",
        "C1": "Tùy chọn. Câu ví dụ (tối đa 1000 ký tự).",
        "D1": "Tùy chọn. Phiên âm, ví dụ /həˈloʊ/ (tối đa 128 ký tự).",
    }
    fill = PatternFill("solid", fgColor="4F46E5")
    for ref, text in notes.items():
        c = ws[ref]
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = fill
        c.alignment = Alignment(vertical="center")
        c.comment = Comment(text + "\nXóa 3 dòng mẫu trước khi nhập dữ liệu của bạn.", "Hướng dẫn")
    for col, w in zip("ABCD", (18, 24, 44, 18)):
        ws.column_dimensions[col].width = w
    ws.row_dimensions[1].height = 22
    ws.freeze_panes = "A2"
    for row in ws.iter_rows(min_row=2, max_row=ws.max_row):
        for c in row:
            c.number_format = "@"
    wb.save(TEMPLATES / "vocabulary.xlsx")


def shade(cell, color: str) -> None:
    pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), color)
    pr.append(shd)


def table(doc, header, rows, widths=None):
    t = doc.add_table(rows=1, cols=len(header))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(header):
        cell = t.rows[0].cells[i]
        cell.text = ""
        run = cell.paragraphs[0].add_run(h)
        run.bold = True
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        shade(cell, "4F46E5")
    for r in rows:
        cells = t.add_row().cells
        for i, v in enumerate(r):
            cells[i].text = v
    if widths:
        for row in t.rows:
            for i, w in enumerate(widths):
                row.cells[i].width = Pt(w)
    doc.add_paragraph()
    return t


def guide() -> None:
    doc = word()
    doc.add_heading("Nhập nhiều bài học từ Word", 0)
    doc.add_paragraph("Chỉ tải lên file mẫu LessonTemplate.docx đã chỉnh sửa. File hướng dẫn này dùng để đọc. Mỗi file mẫu chứa từ 1 đến 100 bài trong cùng một Module.")
    doc.add_heading("1   Soạn bài theo mẫu",1)
    doc.add_paragraph("Trong Word, chọn Home → Styles. Thay chữ trực tiếp để giữ kiểu đoạn. Muốn thêm bài, sao chép cả bài mẫu rồi đổi tên và nội dung. Nếu chỉ cần một bài, xóa bài mẫu thứ hai.")
    table(doc, ["Kiểu đoạn trong Word", "Nội dung cần điền"], [
        ["Heading 1  ·  Tiêu đề 1", "Tên bài mới, tối đa 200 ký tự. Mỗi tên chỉ dùng một lần."],
        ["Normal  ·  Bình thường", "Viết phần giới thiệu bắt buộc ngay dưới tên bài."],
        ["Heading 2  ·  Tiêu đề 2", "Giữ tên Ngữ pháp hoặc Bài đọc. Mỗi mục xuất hiện tối đa một lần trong bài."],
        ["Normal  ·  Bình thường", "Nhập nội dung dưới mỗi mục. Nếu bỏ mục, xóa cả tên mục và nội dung."],
    ])
    doc.add_paragraph("Mỗi phần văn bản tối đa 20.000 ký tự. Lưu dạng .docx tối đa 5 MiB. Không chèn bảng, ảnh, liên kết hay âm thanh. Mẫu cũ dùng Title chỉ tạo một bài.")
    doc.add_heading("2   Xem trước và ghép âm thanh nếu cần",1)
    doc.add_paragraph("Vào Import dữ liệu → Lesson Word. Chọn khóa học và Module. Bài mới được thêm vào cuối Module theo thứ tự trong Word. Chọn file Word rồi bấm Xem trước.")
    doc.add_paragraph("Có thể bỏ qua âm thanh. Nếu có, chọn các tệp MP3 hoặc WAV riêng, tối đa 5 MiB mỗi tệp. Đặt tên trùng với tên bài, ví dụ Meeting a Classmate.mp3. Kiểm tra hoặc chọn lại tệp cạnh từng bài.")
    doc.add_heading("3   Kiểm tra và lưu bản nháp",1)
    doc.add_paragraph("Nếu trùng tên, đổi tên bài trong Word. Để đổi thứ tự sau khi nhập, mở bài học và chọn Thông tin bài. Khi đã đúng, bấm Xác nhận import. Nếu một bài lỗi, cả đợt sẽ không tạo bài mới.")
    doc.add_paragraph("Mở từng bài để kiểm tra và xuất bản học liệu. Thêm từ vựng qua Excel và chuẩn bị bài tập cuối bài trước khi xuất bản bài học.")
    doc.save(GUIDES / "LessonTemplate-Guide.docx")


if __name__ == "__main__":
    lesson_template()
    vocabulary_template()
    guide()
    print("done")
