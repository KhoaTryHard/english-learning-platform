"""Import the team's extracted toeic-functional-v1 package into the local 5174 stack."""

import argparse
import hashlib
import json
import os
import secrets
import time
import uuid
import zipfile
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import requests


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".local/real-data"
SECRETS = ROOT / ".secrets"
ORIGIN = "http://127.0.0.1:5174"
CHECKPOINT = DATA / "checkpoint.json"
PASSWORDS = SECRETS / "khoa-backlog-demo-realdata-learners.json"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save(path, value):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(value, indent=2, ensure_ascii=False), encoding="utf-8")
    temp.replace(path)


def check_package():
    manifest_path = DATA.parent / "package-checksums.json"
    if manifest_path.exists():
        manifest = read(manifest_path)
    else:
        with zipfile.ZipFile(DATA.parent / "TOEIC-system-seed-v1.zip") as archive:
            manifest = json.loads(archive.read("package-checksums.json").decode("utf-8-sig"))
    require("seed-data.json" in manifest, "Missing dataset checksum")
    for name, digest in manifest.items():
        path = (DATA / name).resolve()
        require(path.is_relative_to(DATA.resolve()), "Unexpected archive path")
        require(hashlib.sha256(path.read_bytes()).hexdigest() == digest, f"Checksum: {name}")
    data = read(DATA / "seed-data.json")
    require(data["datasetVersion"] == "toeic-functional-v1", "Unknown dataset")
    return data


def lock_seed(file):
    # Release automatically on process exit, including interrupted imports.
    if os.name == "nt":
        import msvcrt

        msvcrt.locking(file.fileno(), msvcrt.LK_NBLCK, 1)
    else:
        import fcntl

        fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)


class Client:
    def __init__(self):
        self.session = requests.Session()
        self.session.trust_env = False
        self.session.headers["Origin"] = ORIGIN

    def call(self, method, path, body=None, expected=200, **options):
        headers = options.pop("headers", {})
        if method != "GET":
            headers["X-CSRF-Token"] = self.get("/auth/csrf")["csrfToken"]
        response = self.session.request(
            method, ORIGIN + "/api/v1" + path, json=body, headers=headers,
            timeout=40, allow_redirects=False, **options,
        )
        if response.status_code != expected:
            code = response.json().get("code") if "json" in response.headers.get("Content-Type", "") else ""
            raise RuntimeError(f"{method} {path}: {response.status_code} {code}")
        if response.content:
            return response.json()

    def get(self, path):
        return self.call("GET", path)

    def rows(self, path):
        rows = []
        separator = "&" if "?" in path else "?"
        page = 0
        while True:
            result = self.get(f"{path}{separator}size=100&page={page}")
            rows.extend(result["items"])
            page += 1
            if page >= result["totalPages"]:
                return rows

    def login(self, email, password, expected=200):
        return self.call("POST", "/auth/login", dict(email=email, password=password), expected)


def publish(admin, kind, item, key, enabled=True):
    if item["published"] != enabled:
        admin.call("PATCH", f"/admin/{kind}/{item[key]}", {"published": enabled})
        item["published"] = enabled


def ensure_item(admin, kind, existing, body):
    matches = [item for item in existing if item["title"] == body["title"]]
    if not matches:
        return admin.call("POST", "/admin/" + kind, body, 201)
    require(len(matches) == 1, f"Duplicate {kind}: {body['title']}")
    item = matches[0]
    for key, value in body.items():
        require(item[key] == value, f"Changed {kind} {key}: {body['title']}")
    return item


def vocabulary(admin, lesson, lesson_id):
    path = "/admin/vocabulary?lessonId=" + lesson_id
    words = admin.rows(path)
    if not words:
        name = lesson["key"].replace("/", "-") + ".xlsx"
        mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        with (DATA / "imports" / name).open("rb") as file:
            admin.call("POST", "/admin/imports/vocabulary", expected=201,
                       data={"lessonId": lesson_id}, files={"file": (name, file, mime)})
        words = admin.rows(path)
    fields = ("word", "meaning", "example", "phonetic")
    def values(items):
        return Counter(tuple(item.get(k) for k in fields) for item in items)
    require(values(words) == values(lesson["vocabulary"]), "Vocabulary differs: " + lesson["key"])
    for word in words:
        publish(admin, "vocabulary", word, "vocabularyId")
    return [word["vocabularyId"] for word in words]


def sync_questions(admin, assessment, source):
    path = "/admin/assessments/" + assessment["assessmentId"]
    old = admin.get(path)["questions"]
    fields = ("questionType", "content", "points", "options", "correctOptionId", "correctAnswer")
    def definition(item):
        return {key: item[key] for key in fields if key in item}
    remaining = [definition(q) for q in source]
    for question in old:
        value = definition(question)
        require(value in remaining, "Question differs: " + assessment["title"])
        remaining.remove(value)
    for value in remaining:
        admin.call("POST", path + "/questions", value, 201)
    if not assessment["ready"]:
        admin.call("PATCH", path, {"ready": True})


def catalog(admin, data, state):
    courses = {c["courseId"]: c for c in admin.rows("/admin/courses")}
    require(set(courses) == {c["courseId"] for c in data["courses"]}, "Check the isolated Course/Level seed")
    for source in data["courses"]:
        course = courses[source["courseId"]]
        require(course["name"] == source["name"], "Course name mismatch")
        publish(admin, "courses", course, "courseId")
        state["ids"][source["key"]] = source["courseId"]
    ids = state["ids"]
    for module in data["modules"]:
        course_id = ids[module["courseKey"]]
        item = ensure_item(admin, "modules", admin.rows("/admin/modules?courseId=" + course_id),
                           dict(courseId=course_id, title=module["title"], orderNo=module["orderNo"]))
        publish(admin, "modules", item, "moduleId")
        ids[module["key"]] = item["moduleId"]
    for lesson in data["lessons"]:
        module_id = ids[lesson["moduleKey"]]
        item = ensure_item(admin, "lessons", admin.rows("/admin/lessons?moduleId=" + module_id),
                           dict(moduleId=module_id, title=lesson["title"],
                                orderNo=lesson["orderNo"], content=lesson["introduction"]))
        lesson_id = item["lessonId"]
        ids[lesson["key"]] = lesson_id
        for material in lesson["contents"]:
            body = {k: material[k] for k in ("type", "title", "text", "resourceUrl")}
            body["lessonId"] = lesson_id
            rows = admin.rows("/admin/learning-contents?lessonId=" + lesson_id)
            content = ensure_item(admin, "learning-contents", rows, body)
            require(content["availability"] == "AVAILABLE", "Unavailable: " + material["key"])
            publish(admin, "learning-contents", content, "contentId")
            ids[material["key"]] = content["contentId"]
        state["words"][lesson["key"]] = vocabulary(admin, lesson, lesson_id)
        save(CHECKPOINT, state)
        print("Lesson", lesson["key"], flush=True)
    existing = admin.rows("/admin/assessments")
    for source in data["assessments"]:
        body = dict(courseId=ids[source["courseKey"]], lessonId=ids.get(source["lessonKey"]),
                    title=source["title"], type=source["type"], timeLimitSeconds=source["timeLimitSeconds"])
        item = ensure_item(admin, "assessments", existing, body)
        sync_questions(admin, item, source["questions"])
        ids[source["key"]] = item["assessmentId"]
        save(CHECKPOINT, state)
        print("Assessment", source["key"], flush=True)
    for lesson in data["lessons"]:
        item = admin.get("/admin/lessons/" + ids[lesson["key"]])
        publish(admin, "lessons", item, "lessonId", lesson["published"] or not state.get("complete"))
    state["catalog"] = True
    save(CHECKPOINT, state)


def take(admin, student, state, source, user, mode, correct):
    key = source["key"]
    assessment_id = state["ids"][key]
    path = "/admin/assessments/" + assessment_id
    token = uuid.uuid5(uuid.NAMESPACE_URL, f"toeic-functional-v1/{user}/{key}/{mode}")
    if mode == "timeout":
        admin.call("PATCH", path, {"timeLimitSeconds": 2})
    try:
        attempt = student.call("POST", f"/assessments/{assessment_id}/attempts",
                               expected=201, headers={"Idempotency-Key": str(token)})
    finally:
        # The timer belongs to the attempt snapshot. Restore the normal quiz immediately.
        if mode == "timeout":
            admin.call("PATCH", path, {"timeLimitSeconds": source["timeLimitSeconds"]})
    attempt_path = "/attempts/" + attempt["attemptId"]
    if mode == "timeout":
        for _ in range(12):
            if attempt["status"] == "TIMEOUT":
                return
            time.sleep(0.3)
            attempt = student.get(attempt_path)
        raise RuntimeError("Timeout was not observed")
    if attempt["status"] == "SUBMITTED" and mode != "open":
        return
    require(attempt["status"] == "IN_PROGRESS", "Unexpected attempt status")
    questions = {q["content"].strip(): q for q in source["questions"]}
    answers = []
    for question in attempt["questions"][:correct]:
        original = questions[question["content"]]
        answer = dict(questionId=question["questionId"], questionType=question["questionType"])
        if question["questionType"] == "TRUE_FALSE":
            answer["value"] = original["correctAnswer"]
        else:
            answer["optionId"] = original["correctOptionId"]
        answers.append(answer)
    student.call("PUT", attempt_path + "/answers", {"answers": answers})
    if mode != "open":
        result = student.call("POST", attempt_path + "/submit")
        require(result["earnedPoints"] == len(answers), f"Unexpected score: {key}")


def setup(student, course, index):
    student.call("PUT", "/me/learning-setup", dict(
        courseId=course["courseId"], levelId=course["levels"][index]["levelId"]))


def activity(admin, student, data, state, number):
    course = data["courses"][(number - 1) % 3]
    key = course["key"]
    if number <= 5:
        return
    level = ((number - 1) // 3) % 3
    setup(student, course, level)
    if number <= 10:
        return
    for word in state["words"][key + "/lesson-01"][:3]:
        student.call("PUT", "/me/vocabulary/" + word)
    assessments = {a["key"]: a for a in data["assessments"] if a["courseKey"] == key}
    completed = 16 if 16 <= number <= 20 else 3
    for i in range(1, completed + 1):
        source = assessments[f"{key}/lesson-{i:02d}/exercise"]
        score = 0 if number == 16 else (number + i) % 7
        take(admin, student, state, source, number, "exercise", score)
    if number <= 20:
        take(admin, student, state, assessments[key + "/review-1"], number, "quiz", number % 11)
        if number >= 16:
            take(admin, student, state, assessments[key + "/review-2"], number, "quiz", number % 9)
            take(admin, student, state, assessments[key + "/review-3"], number, "test", number)
    else:
        setup(student, course, (level + 1) % 3)
        take(admin, student, state, assessments[key + "/lesson-01/exercise"], number, "retry", 6)
        take(admin, student, state, assessments[key + "/review-2"], number, "timeout", 0)
        take(admin, student, state, assessments[key + "/lesson-04/exercise"], number, "open", 2)


def learners(admin, data, state):
    require(state.get("catalog"), "Run catalog first")
    if state.get("complete"):
        print("Learner seed already complete")
        return
    accounts = {p["email"]: p for p in admin.rows("/admin/users")}
    if not PASSWORDS.exists():
        require(not any(name.startswith("realdata-") for name in accounts), "Missing learner passwords")
        save(PASSWORDS, {f"learner-{i:02d}": secrets.token_hex(20) for i in range(1, 31)})
    passwords = read(PASSWORDS)
    finished = state.setdefault("learners", {})
    for number in range(1, 31):
        user = f"learner-{number:02d}"
        email = f"realdata-{number:02d}@example.com"
        if user in finished:
            require(accounts[email]["userId"] == finished[user], "Changed user: " + user)
            continue
        student = Client()
        account = accounts.get(email)
        if not account:
            account = student.call("POST", "/auth/register", dict(
                email=email, password=passwords[user], fullName=f"TOEIC Learner {number:02d}"), 201)
        require(account["role"] == "LEARNER", "Unexpected account role")
        if number > 25:
            if account["status"] != "BLOCKED":
                admin.call("PATCH", "/admin/users/" + account["userId"], {"status": "BLOCKED"})
        else:
            student.login(email, passwords[user])
            activity(admin, student, data, state, number)
            student.call("POST", "/auth/logout", expected=204)
        finished[user] = account["userId"]
        save(CHECKPOINT, state)
        print("Seeded", user, flush=True)
    for lesson in data["lessons"]:
        if not lesson["published"]:
            item = admin.get("/admin/lessons/" + state["ids"][lesson["key"]])
            publish(admin, "lessons", item, "lessonId", False)
    state["complete"] = True
    save(CHECKPOINT, state)


def verify_catalog(admin, data, state):
    ids = state["ids"]
    for kind, count, published in [
        ("courses", 3, 3), ("modules", 12, 12), ("lessons", 48, 45),
        ("vocabulary", 480, 480), ("learning-contents", 48, 48),
    ]:
        rows = admin.rows("/admin/" + kind)
        require(len(rows) == count and sum(r["published"] for r in rows) == published, kind)
    lessons = {r["lessonId"]: r for r in admin.rows("/admin/lessons")}
    materials = {r["contentId"]: r for r in admin.rows("/admin/learning-contents")}
    for lesson in data["lessons"]:
        item = lessons[ids[lesson["key"]]]
        require(item["published"] == lesson["published"], lesson["key"])
        for source in lesson["contents"]:
            actual = materials[ids[source["key"]]]
            require(actual["availability"] == "AVAILABLE", source["key"])
            require(actual["resourceUrl"] == source["resourceUrl"], source["key"])
            if source["type"] == "LISTENING":
                url = ORIGIN + source["resourceUrl"]
                head = requests.head(url, timeout=8)
                response = requests.get(url, headers={"Range": "bytes=0-63"}, timeout=8)
                require(head.status_code == 200 and head.headers["Content-Type"] == "audio/mpeg", url)
                require(response.status_code == 206 and len(response.content) == 64, url)
    require(requests.head(ORIGIN + "/seed-media/toeic-upgrade/track-999.mp3", timeout=8).status_code == 404,
            "Missing track must return 404")
    tests = {row["assessmentId"]: row for row in admin.rows("/admin/assessments")}
    require(len(tests) == 57 and sum(a["questionCount"] for a in tests.values()) == 438, "Assessments")
    for source in data["assessments"]:
        test = tests[ids[source["key"]]]
        require(test["ready"] and test["questionCount"] == len(source["questions"]), source["key"])
        require(test["timeLimitSeconds"] == source["timeLimitSeconds"], source["key"])


def verify(admin, data, state):
    require(state.get("complete"), "Learner seed incomplete")
    verify_catalog(admin, data, state)
    passwords = read(PASSWORDS)
    counts = Counter()
    completed = Counter()
    attempts = Counter()
    for number in range(1, 31):
        student = Client()
        user = f"learner-{number:02d}"
        email = f"realdata-{number:02d}@example.com"
        profile = admin.get("/admin/users/" + state["learners"][user])
        require(profile["email"] == email, user)
        if number > 25:
            require(profile["status"] == "BLOCKED", user)
            student.login(email, passwords[user], expected=401)
            counts["blocked"] += 1
            continue
        student.login(email, passwords[user])
        setup_data = student.get("/me/learning-setup")
        course = data["courses"][(number - 1) % 3]
        course_id = course["courseId"]
        require(setup_data["courseId"] == (course_id if number > 5 else None), user + " setup")
        if 6 <= number <= 8:
            levels = student.rows(f"/courses/{course_id}/levels")
            require({v["levelId"] for v in levels} == {v["levelId"] for v in course["levels"]}, "Levels")
            for lesson in data["lessons"]:
                if lesson["courseKey"] != course["key"]:
                    continue
                key = lesson["key"]
                path = "/lessons/" + state["ids"][key]
                if not lesson["published"]:
                    student.call("GET", path, expected=404)
                    continue
                view = student.get(path)
                require(len(view["vocabulary"]) == 10 and len(view["contents"]) == 1, key)
                require(view["exerciseId"] == state["ids"][key + "/exercise"], key)
        results = {r["resultId"]: r for r in student.rows("/me/results")}
        deadline = time.monotonic() + 60
        history = student.rows("/me/history")
        while len(history) < len(results) and time.monotonic() < deadline:
            time.sleep(1)
            history = student.rows("/me/history")
        require({h["resultId"] for h in history} == set(results), user + " history")
        for entry in history:
            result = results[entry["resultId"]]
            require(entry["scorePercent"] == result["scorePercent"], user + " score")
            attempts[course_id, result["assessmentType"]] += 1
            counts[result["assessmentType"]] += 1
            if result["status"] == "TIMEOUT":
                counts["timeouts"] += 1
        ongoing = student.rows("/me/attempts?status=IN_PROGRESS")
        require(len(ongoing) == int(number > 20), user + " in progress")
        counts["open"] += len(ongoing)
        if number > 5:
            progress = student.get("/me/progress?courseId=" + course_id)
            expected = 0 if number <= 10 else 16 if 16 <= number <= 20 else 3
            require(progress["completedLessons"] == expected and progress["totalLessons"] == 16, user)
            completed[course_id] += expected
        if number > 10:
            require(len(student.rows("/me/vocabulary")) == 3, user + " saved vocabulary")
        if number > 20:
            require(len({row["levelIdAtStart"] for row in history}) == 2, user + " level change")
        student.call("POST", "/auth/logout", expected=204)
        print("Verified", user, flush=True)
    require(counts == Counter(EXERCISE=115, QUIZ=20, TEST=5, timeouts=5, open=5, blocked=5), str(counts))
    stats = admin.get("/admin/statistics")
    require(stats["totalLearners"] == 30 and len(stats["courses"]) == 3, "Statistics")
    for row in stats["courses"]:
        course_id = row["courseId"]
        require(row["completedLessonCount"] == completed[course_id], "Completion count")
        for kind in ("EXERCISE", "QUIZ", "TEST"):
            require(row["attemptCounts"][kind] == attempts[course_id, kind], "Result count")
    report = dict(status="PASS", dataset=data["datasetVersion"], counts=counts,
                  completions=sum(completed.values()), statistics=stats)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    save(DATA / f"verification-{stamp}.json", report)
    print("PASS", counts, "completions", report["completions"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["catalog", "learners", "verify", "all"])
    args = parser.parse_args()
    data = check_package()
    state = read(CHECKPOINT) if CHECKPOINT.exists() else {"ids": {}, "words": {}}
    admin = Client()
    admin.login("admin@example.com", (SECRETS / "admin_password").read_text().strip())
    if args.action in ("all", "catalog") and not state.get("complete"):
        catalog(admin, data, state)
    if args.action in ("all", "learners"):
        learners(admin, data, state)
    if args.action in ("all", "verify"):
        verify(admin, data, state)


if __name__ == "__main__":
    with (DATA / "seed.lock").open("a+b") as lock:
        lock.seek(0)
        lock_seed(lock)
        main()
