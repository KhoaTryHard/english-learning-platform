package vn.group7.content;

import java.io.*;
import java.util.*;
import java.util.zip.*;
import javax.xml.parsers.*;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import org.w3c.dom.*;
import vn.group7.core.*;

@Component
public class Imports {
  private final Db db;
  private final ContentStore store;

  public Imports(Db d, ContentStore s) {
    db = d;
    store = s;
  }

  record Item(int location, Map<String, Object> fields) {}

  static final String NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

  static Map<String, Object> issue(
      Integer row, Integer paragraph, String field, String code, String message) {
    return Json.nullable(
        "row", row, "paragraph", paragraph, "field", field, "code", code, "message", message);
  }

  static Map<String, Object> outcome(
      String status,
      Integer total,
      Integer valid,
      Integer invalid,
      int count,
      List<?> ids,
      List<?> errors) {
    return Json.nullable(
        "status",
        status,
        "totalItems",
        total,
        "validCount",
        valid,
        "invalidCount",
        invalid,
        "createdCount",
        count,
        "createdIds",
        ids,
        "errors",
        errors);
  }

  static ApiError fileError(int status, String code, String message) {
    var i = issue(null, null, "file", code, message);
    return new ApiError(
        status,
        code,
        message,
        List.of(),
        Map.of("import", outcome("REJECTED", null, null, null, 0, List.of(), List.of(i))));
  }

  public static Map<String, byte[]> inspect(byte[] bytes) {
    var files = new LinkedHashMap<String, byte[]>();
    long expanded = 0;
    int count = 0;
    try (var zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
      ZipEntry e;
      while ((e = zip.getNextEntry()) != null) {
        String entryName = e.getName().toLowerCase(Locale.ROOT);
        if (entryName.contains("vba") || entryName.contains("/embeddings/"))
          throw fileError(415, "UNSUPPORTED_FILE_TYPE", "Không hỗ trợ macro/embedded object");
        if (++count > 2000
            || e.getName().startsWith("/")
            || e.getName().contains("..")
            || e.getName().contains("\\")
            || files.containsKey(e.getName()))
          throw fileError(422, "IMPORT_VALIDATION_FAILED", "ZIP entry không hợp lệ");
        var data = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = zip.read(buf)) != -1) {
          expanded += n;
          if (expanded > 20 * 1024 * 1024)
            throw fileError(413, "FILE_TOO_LARGE", "File giải nén quá lớn");
          data.write(buf, 0, n);
        }
        byte[] raw = data.toByteArray();
        if (e.getName().endsWith(".xml") || e.getName().endsWith(".rels")) {
          String xml = new String(raw, java.nio.charset.StandardCharsets.UTF_8);
          if (xml.contains("<!DOCTYPE") || xml.contains("<!ENTITY"))
            throw fileError(422, "IMPORT_VALIDATION_FAILED", "Không hỗ trợ DTD/entity");
          if (e.getName().endsWith(".rels")) {
            var doc = document(raw);
            var rels = doc.getElementsByTagNameNS("*", "Relationship");
            for (int j = 0; j < rels.getLength(); j++)
              if ("External".equalsIgnoreCase(((Element) rels.item(j)).getAttribute("TargetMode")))
                throw fileError(
                    422, "IMPORT_VALIDATION_FAILED", "Không hỗ trợ external relationship");
          }
        }
        files.put(e.getName(), raw);
      }
      if (files.isEmpty() || !files.containsKey("[Content_Types].xml"))
        throw fileError(415, "UNSUPPORTED_FILE_TYPE", "Cần file OOXML không mã hóa");
      // The filename and ZIP entry names do not identify a macro-enabled OOXML container.
      var types = document(files.get("[Content_Types].xml")).getElementsByTagNameNS("*", "*");
      for (int i = 0; i < types.getLength(); i++) {
        String type = ((Element) types.item(i)).getAttribute("ContentType").toLowerCase(Locale.ROOT);
        if (type.contains("macroenabled") || type.contains("vbaproject"))
          throw fileError(415, "UNSUPPORTED_FILE_TYPE", "Không hỗ trợ macro-enabled OOXML");
      }
      return files;
    } catch (ApiError e) {
      throw e;
    } catch (Exception e) {
      throw fileError(415, "UNSUPPORTED_FILE_TYPE", "File ZIP/OOXML không hợp lệ");
    }
  }

  static Document document(byte[] raw) throws Exception {
    var f = DocumentBuilderFactory.newInstance();
    f.setNamespaceAware(true);
    f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
    f.setFeature("http://xml.org/sax/features/external-general-entities", false);
    f.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
    f.setAttribute(javax.xml.XMLConstants.ACCESS_EXTERNAL_DTD, "");
    f.setAttribute(javax.xml.XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
    return f.newDocumentBuilder().parse(new ByteArrayInputStream(raw));
  }

  private List<Item> excel(byte[] bytes, List<Map<String, Object>> errors) {
    try (var book = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
      if (book.getNumberOfSheets() != 1
          || !book.getSheetName(0).equals("VOCABULARY")
          || book.isSheetHidden(0)
          || book.isSheetVeryHidden(0))
        throw fileError(422, "IMPORT_VALIDATION_FAILED", "Cần một sheet VOCABULARY hiện");
      var sheet = book.getSheetAt(0);
      if (sheet.getNumMergedRegions() > 0)
        throw fileError(422, "IMPORT_VALIDATION_FAILED", "Không hỗ trợ merged cell");
      String[] header = {"word", "meaning", "example", "phonetic"};
      var first = sheet.getRow(0);
      if (first == null || first.getLastCellNum() != 4)
        throw fileError(422, "IMPORT_VALIDATION_FAILED", "Header không hợp lệ");
      for (int i = 0; i < 4; i++)
        if (first.getCell(i) == null
            || first.getCell(i).getCellType() != CellType.STRING
            || !header[i].equals(first.getCell(i).getStringCellValue()))
          throw fileError(422, "IMPORT_VALIDATION_FAILED", "Header phải đúng thứ tự");
      var result = new ArrayList<Item>();
      for (var row : sheet) {
        if (row.getRowNum() == 0) continue;
        boolean nonempty = false;
        for (var c : row)
          if (c.getCellType() != CellType.BLANK
              && (c.getCellType() != CellType.STRING || !c.getStringCellValue().isBlank()))
            nonempty = true;
        if (!nonempty) continue;
        if (result.size() >= 1000)
          throw fileError(413, "FILE_TOO_LARGE", "Tối đa 1000 dòng có dữ liệu");
        var fields = new LinkedHashMap<String, Object>();
        for (int i = 0; i < 4; i++) {
          var cell = row.getCell(i);
          if (cell == null || cell.getCellType() == CellType.BLANK) fields.put(header[i], null);
          else if (cell.getCellType() != CellType.STRING) {
            fields.put(header[i], null);
            errors.add(
                issue(
                    row.getRowNum() + 1, null, header[i], "TEXT_REQUIRED", "Chỉ hỗ trợ cell text"));
          } else fields.put(header[i], cell.getStringCellValue());
        }
        for (var c : row)
          if (c.getColumnIndex() >= 4
              && c.getCellType() != CellType.BLANK
              && (c.getCellType() != CellType.STRING || !c.getStringCellValue().isBlank()))
            errors.add(
                issue(
                    row.getRowNum() + 1, null, "row", "EXTRA_COLUMN", "Có dữ liệu ngoài bốn cột"));
        result.add(new Item(row.getRowNum() + 1, fields));
      }
      return result;
    } catch (ApiError e) {
      throw e;
    } catch (Exception e) {
      throw fileError(422, "IMPORT_VALIDATION_FAILED", "Không thể đọc Excel");
    }
  }

  private List<Item> word(Map<String, byte[]> files, List<Map<String, Object>> errors) {
    try {
      if (!files.containsKey("word/document.xml"))
        throw fileError(415, "UNSUPPORTED_FILE_TYPE", "Không phải Word DOCX");
      var doc = document(files.get("word/document.xml"));
      for (String tag : List.of("tbl", "drawing", "object", "pict", "hyperlink", "altChunk"))
        if (doc.getElementsByTagNameNS(NS, tag).getLength() > 0)
          throw fileError(422, "IMPORT_VALIDATION_FAILED", "Word chỉ hỗ trợ paragraph text");
      var ps = doc.getElementsByTagNameNS(NS, "p");
      var items = new ArrayList<Item>();
      Map<String,Object> f = null;
      boolean legacy = false;
      String section = "content";
      var body = new StringBuilder();
      for (int i = 0; i < ps.getLength(); i++) {
        var p = (Element) ps.item(i);
        var text = new StringBuilder();
        appendText(p, text);
        String t = text.toString();
        var styles = p.getElementsByTagNameNS(NS, "pStyle");
        String style = styles.getLength()==0 ? "" : ((Element)styles.item(0)).getAttributeNS(NS,"val");
        if (f == null && t.isBlank()) continue;
        if (f == null || (!legacy && style.equals("Heading1"))) {
          if (f != null) f.put(section, body.toString());
          else {
            legacy = style.equals("Title");
            if (!legacy && !style.equals("Heading1"))
              errors.add(issue(null,i+1,"title","TITLE_STYLE_REQUIRED","Tên bài cần kiểu Heading 1 hoặc Title"));
          }
          if (items.size()>=100) throw fileError(422,"IMPORT_VALIDATION_FAILED","Tối đa 100 bài mỗi file");
          f = new LinkedHashMap<>();
          f.put("title",t);
          items.add(new Item(i+1,f));
          section = "content";
          body.setLength(0);
        } else if (!legacy && style.equals("Heading2")) {
          f.put(section,body.toString());
          body.setLength(0);
          section = switch(t.strip().toLowerCase(Locale.ROOT)) {
            case "ngữ pháp","grammar" -> "GRAMMAR";
            case "bài đọc","reading" -> "READING";
            default -> "unknown";
          };
          if (section.equals("unknown") || f.containsKey(section))
            errors.add(issue(null,items.get(items.size()-1).location,"content","INVALID",
                "Mục sai hoặc lặp ở đoạn "+(i+1)+". Dùng Ngữ pháp hoặc Bài đọc."));
        } else {
          if (body.length()>0) body.append('\n');
          body.append(t);
        }
      }
      if (f!=null) f.put(section,body.toString());
      return items;
    } catch (ApiError e) {
      throw e;
    } catch (Exception e) {
      throw fileError(422, "IMPORT_VALIDATION_FAILED", "Không thể đọc Word");
    }
  }

  static void appendText(Node n, StringBuilder text) {
    if (NS.equals(n.getNamespaceURI())) {
      if ("t".equals(n.getLocalName())) {
        text.append(n.getTextContent());
        return;
      }
      if ("br".equals(n.getLocalName())) text.append('\n');
      if ("tab".equals(n.getLocalName())) text.append('\t');
    }
    for (Node c = n.getFirstChild(); c != null; c = c.getNextSibling()) appendText(c, text);
  }

  public Map<String, Object> run(String type, MultipartFile file, UUID parent, Integer order) {
    return run(type,file,parent,order,false,"");
  }

  public Map<String,Object> run(String type, MultipartFile file, UUID parent, Integer order,
      boolean preview, String audioIds) {
    String ext = type.equals("vocabulary") ? ".xlsx" : ".docx",
        mime =
            type.equals("vocabulary")
                ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    if (file.getOriginalFilename() == null
        || !file.getOriginalFilename().toLowerCase(Locale.ROOT).endsWith(ext)
        || !mime.equals(file.getContentType()))
      throw fileError(415, "UNSUPPORTED_FILE_TYPE", "Sai định dạng import");
    if (file.getSize() > 5 * 1024 * 1024) throw fileError(413, "FILE_TOO_LARGE", "Tối đa 5 MiB");
    store.row(type.equals("vocabulary") ? "lessons" : "modules", parent);
    if (!type.equals("vocabulary") && (order == null || order < 1))
      throw ApiError.bad("orderNo", "Cần số nguyên dương");
    byte[] bytes;
    try {
      bytes = file.getBytes();
    } catch (IOException e) {
      throw fileError(422, "IMPORT_VALIDATION_FAILED", "Không thể đọc file");
    }
    var files = inspect(bytes);
    if (type.equals("vocabulary") && !files.containsKey("xl/workbook.xml"))
      throw fileError(415, "UNSUPPORTED_FILE_TYPE", "Không phải Excel XLSX");
    var errors = new ArrayList<Map<String, Object>>();
    var items = type.equals("vocabulary") ? excel(bytes, errors) : word(files, errors);
    Set<String> keys = new HashSet<>();
    boolean dbDuplicate = false;
    String[] audio = audioIds.isEmpty() ? new String[items.size()] : audioIds.split(",",-1);
    if (audio.length != items.size() || (order!=null && (long)order+items.size()-1>Integer.MAX_VALUE))
      throw ApiError.bad("orderNo","Kiểm tra thứ tự và số bài");
    var rows = new ArrayList<Map<String,Object>>();
    for (var item : items) {
      var f = item.fields;
      for (var field :
          type.equals("vocabulary")
              ? List.of("word", "meaning", "example", "phonetic")
              : List.of("title", "content")) {
        int max =
            switch (field) {
              case "word", "phonetic" -> 128;
              case "meaning" -> 500;
              case "example" -> 1000;
              case "title" -> 200;
              default -> 20000;
            };
        try {
          f.put(
              field, Input.text(f.get(field), max, Set.of("example", "phonetic").contains(field)));
        } catch (ApiError e) {
          errors.add(
              issue(
                  type.equals("vocabulary") ? item.location : null,
                  type.equals("vocabulary") ? null : item.location,
                  field,
                  "INVALID",
                  e.getMessage()));
        }
      }
      if (type.equals("vocabulary") && f.get("word") != null && f.get("meaning") != null) {
        String w = Input.norm(f.get("word").toString()),
            m = Input.norm(f.get("meaning").toString()),
            key = w + "\u0000" + m;
        if (!keys.add(key))
          errors.add(
              issue(item.location, null, "word", "IMPORT_DUPLICATE", "Trùng từ/nghĩa trong file"));
        if (db.count(
                "SELECT count(*) FROM vocabulary WHERE lesson_id=? AND word_normalized=? AND"
                    + " meaning_normalized=?",
                parent,
                w,
                m)
            > 0) {
          dbDuplicate = true;
          errors.add(
              issue(item.location, null, "word", "IMPORT_DUPLICATE", "Từ đã có trong Lesson"));
        }
      }
      if (type.equals("lessons")) {
        int index = rows.size();
        int position = order + index;
        String title = Objects.toString(f.get("title"),"");
        String key = Input.norm(title);
        if (!keys.add(key))
          errors.add(issue(null,item.location,"title","IMPORT_DUPLICATE","Trùng tên trong file"));
        if (db.count("SELECT count(*) FROM lesson WHERE module_id=? AND (title_normalized=? OR order_no=?)",
              parent,key,position)>0) {
          dbDuplicate = true;
          errors.add(issue(null,item.location,"title","IMPORT_DUPLICATE","Trùng tên hoặc thứ tự "+position+" trong Module"));
        }
        for (String section : List.of("GRAMMAR","READING")) {
          if (!f.containsKey(section)) continue;
          String value = f.get(section).toString();
          if (value.isBlank() || value.length()>20000)
            errors.add(issue(null,item.location,section,"INVALID","Cần từ 1 đến 20.000 ký tự"));
        }
        if (audio[index]!=null && !audio[index].isEmpty()) {
          UUID audioId = Input.id(audio[index]);
          if (db.count("SELECT count(*) FROM audio_file WHERE audio_id=?",audioId)==0)
            throw ApiError.bad("audioIds","Không tìm thấy tệp nghe");
          f.put("audio",AudioController.PREFIX+audioId);
        }
        rows.add(Map.of("orderNo",position,"title",title,"grammar",f.containsKey("GRAMMAR"),
            "reading",f.containsKey("READING"),"content",Objects.toString(f.get("content"),"")));
      }
    }
    if (items.isEmpty())
      errors.add(issue(null, null, "file", "EMPTY_IMPORT", "File không có nội dung"));
    if (!errors.isEmpty()) {
      if (type.equals("lessons"))
        for (var error : errors)
          for (var lesson : items)
            if (Objects.equals(error.get("paragraph"),lesson.location))
              error.put("message",lesson.fields.get("title")+" — "+error.get("message"));
      long invalid =
          errors.stream()
              .map(x -> x.get(type.equals("vocabulary") ? "row" : "paragraph"))
              .filter(Objects::nonNull)
              .distinct()
              .count();
      int inv = (int) Math.min(invalid, items.size());
      boolean conflictOnly =
          dbDuplicate
              && errors.stream().allMatch(error -> "IMPORT_DUPLICATE".equals(error.get("code")));
      throw new ApiError(
          conflictOnly ? 409 : 422,
          conflictOnly ? "IMPORT_DUPLICATE" : "IMPORT_VALIDATION_FAILED",
          "Import bị từ chối",
          List.of(),
          Map.of(
              "import",
              outcome("REJECTED", items.size(), items.size() - inv, inv, 0, List.of(), errors)));
    }
    if (preview) return Map.of("lessons",rows);
    try {
      return db.tx(
          () -> {
            var ids = new ArrayList<UUID>();
            for (var item : items) {
              var f = item.fields;
              UUID id = UUID.randomUUID();
              if (type.equals("vocabulary"))
                db.run(
                    "INSERT INTO"
                        + " vocabulary(vocabulary_id,lesson_id,word,meaning,example,phonetic,word_normalized,meaning_normalized)"
                        + " VALUES(?,?,?,?,?,?,?,?)",
                    id,
                    parent,
                    f.get("word"),
                    f.get("meaning"),
                    f.get("example"),
                    f.get("phonetic"),
                    Input.norm(f.get("word").toString()),
                    Input.norm(f.get("meaning").toString()));
              else {
                db.run(
                    "INSERT INTO"
                        + " lesson(lesson_id,module_id,title,title_normalized,content,order_no)"
                        + " VALUES(?,?,?,?,?,?)",
                    id,
                    parent,
                    f.get("title"),
                    Input.norm(f.get("title").toString()),
                    f.get("content"),
                    order + ids.size());
                for (String section : List.of("GRAMMAR","READING")) {
                  if (f.containsKey(section))
                    db.run("INSERT INTO learning_content(lesson_id,type,title,text) VALUES(?,?,?,?)",
                        id,section,section.equals("GRAMMAR") ? "Ngữ pháp" : "Bài đọc",f.get(section));
                }
                if (f.containsKey("audio"))
                  db.run("INSERT INTO learning_content(lesson_id,type,title,resource_url) VALUES(?,'LISTENING','Bài nghe',?)",
                      id,f.get("audio"));
              }
              ids.add(id);
            }
            return outcome("SUCCESS", items.size(), items.size(), 0, ids.size(), ids, List.of());
          });
    } catch (ApiError e) {
      throw new ApiError(
          e.status,
          e.status == 409 ? "IMPORT_DUPLICATE" : e.code,
          e.getMessage(),
          List.of(),
          Map.of(
              "import",
              outcome(
                  "REJECTED",
                  items.size(),
                  items.size(),
                  0,
                  0,
                  List.of(),
                  List.of(issue(null, null, "file", e.code, "Transaction đã rollback")))));
    }
  }
}
