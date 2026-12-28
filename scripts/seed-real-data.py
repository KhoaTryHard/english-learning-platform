"""Import the team's extracted toeic-courses-v2 package through the public API.

The package describes everything: courses, lessons, questions and what each learner did.
Running it again continues from the checkpoint. Existing courses are left alone.
"""

import argparse
import hashlib
import json
import os
import secrets
import threading
import time
import uuid
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

import requests


ROOT = Path(__file__).resolve().parents[1]
SECRETS = ROOT / ".secrets"
VERSION = "toeic-courses-v2"
WORKERS = 4
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save(path, value):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(value, indent=2, ensure_ascii=False), encoding="utf-8")
    temp.replace(path)


def check_package(folder):
    manifest = read(folder / "package-checksums.json")
    require("seed-data.json" in manifest, "Missing dataset checksum")
    for name, digest in manifest.items():
        path = (folder / name).resolve()
        require(path.is_relative_to(folder.resolve()), "Unexpected package path")
        require(hashlib.sha256(path.read_bytes()).hexdigest() == digest, f"Checksum: {name}")
    data = read(folder / "seed-data.json")
    require(data["datasetVersion"] == VERSION, "Unknown dataset")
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
    def __init__(self, origin):
        self.origin = origin
        self.session = requests.Session()
        self.session.trust_env = False
        self.session.headers["Origin"] = origin
        self.csrf = None

    def call(self, method, path, body=None, expected=200, **options):
        headers = options.pop("headers", {})
        if method != "GET":
            if not self.csrf:
                self.csrf = self.get("/auth/csrf")["csrfToken"]
            headers["X-CSRF-Token"] = self.csrf
        response = self.session.request(
            method, self.origin + "/api/v1" + path, json=body, headers=headers,
            timeout=40, allow_redirects=False, **options,
        )
        if path.startswith("/auth/") and method != "GET":
            self.csrf = None  # Signing in or out starts a new session.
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


class Seed:
    def __init__(self, origin, folder):
        self.origin = origin
        self.folder = folder
        self.data = check_package(folder)
        site = urlsplit(origin)
        self.checkpoint = folder / f"checkpoint-{site.hostname}-{site.port}.json"
        self.password_file = SECRETS / f"{VERSION}-learners.json"
        self.state = read(self.checkpoint) if self.checkpoint.exists() else {}
        for name in ("ids", "words", "learners"):
            self.state.setdefault(name, {})
        self.assessments = {a["key"]: a for a in self.data["assessments"]}
        self.quiz_locks = {key: threading.Lock() for key in self.assessments}
        self.state_lock = threading.Lock()
        self.local = threading.local()

    @property
    def admin(self):
        """One signed-in Admin session per worker thread."""
        if not hasattr(self.local, "admin"):
            client = Client(self.origin)
            client.login("admin@example.com", (SECRETS / "admin_password").read_text().strip())
            self.local.admin = client
        return self.local.admin

    def remember(self, section, key, value):
        with self.state_lock:
            self.state[section][key] = value
        return value

    def save_state(self):
        with self.state_lock:
            save(self.checkpoint, self.state)

    def each(self, action, items):
        with ThreadPoolExecutor(WORKERS) as pool:
            return list(pool.map(action, items))

    # Catalog

    def publish(self, kind, item, key):
        if not item["published"]:
            self.admin.call("PATCH", f"/admin/{kind}/{item[key]}", {"published": True})
            item["published"] = True

    def ensure(self, kind, existing, body, name="title", also=()):
        """Create an item, or accept the one from an earlier run if it is unchanged."""
        matches = [x for x in existing if all(x[k] == body[k] for k in (name, *also))]
        if not matches:
            return self.admin.call("POST", "/admin/" + kind, body, 201)
        require(len(matches) == 1, f"Duplicate {kind}: {body[name]}")
        for key, value in body.items():
            require(matches[0][key] == value, f"Changed {kind} {key}: {body[name]}")
        return matches[0]

    def vocabulary(self, lesson, lesson_id):
        path = "/admin/vocabulary?lessonId=" + lesson_id
        words = self.admin.rows(path)
        if not words:
            name = lesson["key"].replace("/", "-") + ".xlsx"
            with (self.folder / "imports" / name).open("rb") as file:
                self.admin.call("POST", "/admin/imports/vocabulary", expected=201,
                                data={"lessonId": lesson_id}, files={"file": (name, file, XLSX)})
            words = self.admin.rows(path)
        fields = ("word", "meaning", "example", "phonetic")

        def values(items):
            return Counter(tuple(item.get(k) for k in fields) for item in items)

        require(values(words) == values(lesson["vocabulary"]), "Vocabulary differs: " + lesson["key"])
        for word in words:
            self.publish("vocabulary", word, "vocabularyId")
        order = [v["word"] for v in lesson["vocabulary"]]
        return [w["vocabularyId"] for w in sorted(words, key=lambda w: order.index(w["word"]))]

    def questions(self, assessment, source):
        path = "/admin/assessments/" + assessment["assessmentId"]
        old = self.admin.get(path)["questions"]
        fields = ("questionType", "content", "points", "options", "correctOptionId", "correctAnswer")

        def definition(item):
            return {key: item[key] for key in fields if key in item}

        remaining = [definition(q) for q in source]
        for question in old:
            value = definition(question)
            require(value in remaining, "Question differs: " + assessment["title"])
            remaining.remove(value)
        for value in remaining:
            self.admin.call("POST", path + "/questions", value, 201)
        if not assessment["ready"]:
            self.admin.call("PATCH", path, {"ready": True})

    def course(self, course):
        admin, ids = self.admin, self.state["ids"]
        mine = lambda items: [x for x in items if x["courseKey"] == course["key"]]
        course_id = ids[course["key"]]
        existing = admin.rows("/admin/modules?courseId=" + course_id)
        for module in mine(self.data["modules"]):
            item = self.ensure("modules", existing,
                               dict(courseId=course_id, title=module["title"], orderNo=module["orderNo"]))
            self.publish("modules", item, "moduleId")
            self.remember("ids", module["key"], item["moduleId"])
        for lesson in mine(self.data["lessons"]):
            module_id = ids[lesson["moduleKey"]]
            item = self.ensure("lessons", admin.rows("/admin/lessons?moduleId=" + module_id),
                               dict(moduleId=module_id, title=lesson["title"],
                                    orderNo=lesson["orderNo"], content=lesson["introduction"]))
            lesson_id = self.remember("ids", lesson["key"], item["lessonId"])
            existing = admin.rows("/admin/learning-contents?lessonId=" + lesson_id)
            for material in lesson["contents"]:
                body = {k: material[k] for k in ("type", "title", "text", "resourceUrl")}
                content = self.ensure("learning-contents", existing, dict(body, lessonId=lesson_id), also=("type",))
                require(content["availability"] == "AVAILABLE", "Unavailable: " + material["key"])
                self.publish("learning-contents", content, "contentId")
                self.remember("ids", material["key"], content["contentId"])
            self.remember("words", lesson["key"], self.vocabulary(lesson, lesson_id))
        existing = admin.rows("/admin/assessments")
        for source in mine(self.data["assessments"]):
            body = dict(courseId=course_id, lessonId=ids.get(source["lessonKey"]),
                        title=source["title"], type=source["type"], timeLimitSeconds=source["timeLimitSeconds"])
            item = self.ensure("assessments", existing, body, also=("courseId",))
            self.questions(item, source["questions"])
            self.remember("ids", source["key"], item["assessmentId"])
        # A lesson needs its ready exercise, and learners see a course only after all of it is ready.
        for lesson in mine(self.data["lessons"]):
            self.publish("lessons", admin.get("/admin/lessons/" + ids[lesson["key"]]), "lessonId")
        self.publish("courses", admin.get("/admin/courses/" + course_id), "courseId")
        self.save_state()
        print("Course", course["name"], flush=True)

    def catalog(self):
        existing = self.admin.rows("/admin/courses")
        for source in self.data["courses"]:
            # content-seed may have created the course already, with the package's own ID.
            course = self.ensure("courses", existing, dict(name=source["name"]), name="name")
            self.remember("ids", source["key"], course["courseId"])
        self.each(self.course, self.data["courses"])
        self.state["catalog"] = True
        self.save_state()

    # Learners

    def take(self, student, learner, step):
        source = self.assessments[step["assessment"]]
        assessment_id = self.state["ids"][source["key"]]
        path = "/admin/assessments/" + assessment_id
        token = uuid.uuid5(uuid.NAMESPACE_URL, f"{VERSION}/{learner['key']}/{source['key']}/{step['attempt']}")
        timeout = step["do"] == "timeout"
        with self.quiz_locks[source["key"]]:  # Nobody else may start this quiz while it is shortened.
            if timeout:
                self.admin.call("PATCH", path, {"timeLimitSeconds": 2})
            try:
                attempt = student.call("POST", f"/assessments/{assessment_id}/attempts",
                                       expected=201, headers={"Idempotency-Key": str(token)})
            finally:
                # The timer belongs to the attempt snapshot. Restore the normal quiz immediately.
                if timeout:
                    self.admin.call("PATCH", path, {"timeLimitSeconds": source["timeLimitSeconds"]})
        attempt_path = "/attempts/" + attempt["attemptId"]
        if timeout:
            for _ in range(20):
                if attempt["status"] == "TIMEOUT":
                    return
                time.sleep(0.3)
                attempt = student.get(attempt_path)
            raise RuntimeError("Timeout was not observed")
        if attempt["status"] == "SUBMITTED" and step["do"] == "submit":
            return
        require(attempt["status"] == "IN_PROGRESS", "Unexpected attempt status")
        originals = {q["content"].strip(): q for q in source["questions"]}
        shown = attempt["questions"]
        correct = round(len(shown) * step["percent"] / 100)
        if step["do"] == "open":
            shown = shown[:correct]  # Left unfinished: only the first answers are saved.
        answers = []
        for number, question in enumerate(shown):
            original = originals[question["content"]]
            right = number < correct
            answer = dict(questionId=question["questionId"], questionType=question["questionType"])
            if question["questionType"] == "TRUE_FALSE":
                answer["value"] = original["correctAnswer"] == right
            else:
                answer["optionId"] = original["correctOptionId"] if right else next(
                    o["optionId"] for o in original["options"] if o["optionId"] != original["correctOptionId"])
            answers.append(answer)
        student.call("PUT", attempt_path + "/answers", {"answers": answers})
        if step["do"] == "submit":
            result = student.call("POST", attempt_path + "/submit")
            require(result["earnedPoints"] == correct, f"Unexpected score: {source['key']}")

    def learners(self):
        require(self.state.get("catalog"), "Run catalog first")
        accounts = {p["email"]: p for p in self.admin.rows("/admin/users")}
        passwords = read(self.password_file) if self.password_file.exists() else {}
        missing = [x["key"] for x in self.data["learners"] if x["key"] not in passwords]
        if missing:
            taken = [x["email"] for x in self.data["learners"] if x["key"] in missing and x["email"] in accounts]
            require(not taken, "Missing learner passwords")
            save(self.password_file, passwords | {key: secrets.token_hex(12) for key in missing})
            passwords = read(self.password_file)
        self.each(lambda learner: self.learner(learner, accounts.get(learner["email"]), passwords[learner["key"]]),
                  self.data["learners"])

    def learner(self, learner, account, password):
        key, email, finished = learner["key"], learner["email"], self.state["learners"]
        if key in finished:
            require(account and account["userId"] == finished[key], "Changed user: " + key)
            return
        student = Client(self.origin)
        if not account:
            account = student.call("POST", "/auth/register", dict(
                email=email, password=password, fullName=learner["fullName"]), 201)
        require(account["role"] == "LEARNER", "Unexpected account role")
        if learner["blocked"]:
            if account["status"] != "BLOCKED":
                self.admin.call("PATCH", "/admin/users/" + account["userId"], {"status": "BLOCKED"})
        else:
            student.login(email, password)
            for step in learner["steps"]:
                if step["do"] == "enroll":
                    student.call("PUT", "/me/learning-setup", {"courseId": self.state["ids"][step["course"]]})
                elif step["do"] == "save":
                    for word in self.state["words"][step["lesson"]][:step["count"]]:
                        student.call("PUT", "/me/vocabulary/" + word)
                else:
                    self.take(student, learner, step)
            student.call("POST", "/auth/logout", expected=204)
        self.remember("learners", key, account["userId"])
        self.save_state()
        print("Seeded", key, learner["scenario"], flush=True)

    # Verification

    def verify_catalog(self):
        ids, data = self.state["ids"], self.data
        shown = {}
        for kind, key, sources in [
            ("courses", "courseId", data["courses"]), ("modules", "moduleId", data["modules"]),
            ("lessons", "lessonId", data["lessons"]),
            ("learning-contents", "contentId", [c for x in data["lessons"] for c in x["contents"]]),
        ]:
            shown[kind] = {r[key]: r for r in self.admin.rows("/admin/" + kind)}
            for source in sources:
                require(shown[kind][ids[source["key"]]]["published"], f"{kind}: {source['key']}")
        words = {r["vocabularyId"]: r for r in self.admin.rows("/admin/vocabulary")}
        for lesson in data["lessons"]:
            found = [words[i] for i in self.state["words"][lesson["key"]]]
            require([w["word"] for w in found] == [v["word"] for v in lesson["vocabulary"]], lesson["key"])
            require(all(w["published"] for w in found), "Vocabulary: " + lesson["key"])
            for source in lesson["contents"]:
                actual = shown["learning-contents"][ids[source["key"]]]
                require(actual["availability"] == "AVAILABLE", source["key"])
                require(actual["resourceUrl"] == source["resourceUrl"], source["key"])
                if source["resourceUrl"]:
                    url = self.origin + source["resourceUrl"]
                    head = requests.head(url, timeout=8)
                    part = requests.get(url, headers={"Range": "bytes=0-63"}, timeout=8)
                    require(head.status_code == 200 and head.headers["Content-Type"] == "audio/mpeg", url)
                    require(part.status_code == 206 and len(part.content) == 64, url)
        tests = {row["assessmentId"]: row for row in self.admin.rows("/admin/assessments")}
        for source in data["assessments"]:
            test = tests[ids[source["key"]]]
            require(test["ready"] and test["questionCount"] == len(source["questions"]), source["key"])
            require(test["timeLimitSeconds"] == source["timeLimitSeconds"], source["key"])

    def verify(self):
        require(self.state.get("catalog") and len(self.state["learners"]) == len(self.data["learners"]),
                "Seed incomplete")
        self.verify_catalog()
        ids, passwords = self.state["ids"], read(self.password_file)
        totals = self.each(lambda x: self.verify_learner(x, passwords[x["key"]]), self.data["learners"])
        counts, completed, attempts = (sum(part, Counter()) for part in zip(*totals))
        statistics = {r["courseId"]: r for r in self.admin.get("/admin/statistics")["courses"]}
        for course in self.data["courses"]:
            row = statistics[ids[course["key"]]]
            require(row["completedLessonCount"] == completed[row["courseId"]], "Completions: " + course["name"])
            for kind in ("EXERCISE", "QUIZ", "TEST"):
                require(row["attemptCounts"][kind] == attempts[row["courseId"], kind], f"{kind}: {course['name']}")
        report = dict(status="PASS", dataset=VERSION, origin=self.origin, counts=counts,
                      completions=sum(completed.values()),
                      verifiedAt=datetime.now(timezone.utc).isoformat(timespec="seconds"))
        save(self.folder / f"verification-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}.json", report)
        print("PASS", dict(counts), "completions", report["completions"])

    def verify_learner(self, learner, password):
        ids, lessons = self.state["ids"], self.data["lessons"]
        counts, completed, attempts = Counter(), Counter(), Counter()
        key, email = learner["key"], learner["email"]
        student = Client(self.origin)
        profile = self.admin.get("/admin/users/" + self.state["learners"][key])
        require(profile["email"] == email and profile["fullName"] == learner["fullName"], key)
        if learner["blocked"]:
            require(profile["status"] == "BLOCKED", key)
            student.login(email, password, expected=401)
            counts["blocked"] += 1
            return counts, completed, attempts
        student.login(email, password)
        courses = [s["course"] for s in learner["steps"] if s["do"] == "enroll"]
        finished = [s for s in learner["steps"] if s["do"] in ("submit", "timeout")]
        expected = Counter(self.assessments[s["assessment"]]["type"] for s in finished)
        done = defaultdict(set)
        for s in finished:
            source = self.assessments[s["assessment"]]
            if source["lessonKey"]:
                done[source["courseKey"]].add(source["lessonKey"])
        setup = student.get("/me/learning-setup")
        require(setup["courseId"] == (ids[courses[-1]] if courses else None), key + " setup")
        require({e["courseId"] for e in setup["enrollments"]} == {ids[c] for c in courses}, key + " enrollments")
        if learner["scenario"] in ("enrolled", "multi-skill"):
            for lesson in (x for x in lessons if x["courseKey"] in courses):
                view = student.get("/lessons/" + ids[lesson["key"]])
                require(len(view["vocabulary"]) == len(lesson["vocabulary"]), lesson["key"])
                require(len(view["contents"]) == len(lesson["contents"]), lesson["key"])
                require(view["exerciseId"] == ids[lesson["key"] + "/exercise"], lesson["key"])
        results = {r["resultId"]: r for r in student.rows("/me/results")}
        require(Counter(r["assessmentType"] for r in results.values()) == expected, key + " results")
        deadline = time.monotonic() + 60
        history = student.rows("/me/history")
        while len(history) < len(results) and time.monotonic() < deadline:
            time.sleep(1)
            history = student.rows("/me/history")
        require({h["resultId"] for h in history} == set(results), key + " history")
        for entry in history:
            result = results[entry["resultId"]]
            require(entry["scorePercent"] == result["scorePercent"], key + " score")
            attempts[entry["courseId"], result["assessmentType"]] += 1
            counts[result["assessmentType"]] += 1
            counts["timeouts"] += result["status"] == "TIMEOUT"
        ongoing = student.rows("/me/attempts?status=IN_PROGRESS")
        require(len(ongoing) == sum(s["do"] == "open" for s in learner["steps"]), key + " in progress")
        counts["open"] += len(ongoing)
        for course in courses:
            progress = student.get("/me/progress?courseId=" + ids[course])
            total = sum(x["courseKey"] == course for x in lessons)
            require(progress["completedLessons"] == len(done[course]), key + " progress " + course)
            require(progress["totalLessons"] == total, key + " lessons " + course)
            completed[ids[course]] += len(done[course])
        require(len(student.rows("/me/vocabulary")) ==
                sum(s["count"] for s in learner["steps"] if s["do"] == "save"), key + " saved vocabulary")
        student.call("POST", "/auth/logout", expected=204)
        print("Verified", key, flush=True)
        return counts, completed, attempts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["catalog", "learners", "verify", "all"])
    parser.add_argument("--data-dir", type=Path, default=ROOT / ".local/toeic-v2")
    parser.add_argument("--origin", default="http://127.0.0.1:5174")
    args = parser.parse_args()
    require(urlsplit(args.origin).hostname in ("127.0.0.1", "localhost"), "Local stacks only")
    with (args.data_dir / "seed.lock").open("a+b") as lock:
        lock.seek(0)
        lock_seed(lock)
        seed = Seed(args.origin.rstrip("/"), args.data_dir)
        for action in ("catalog", "learners", "verify"):
            if args.action in ("all", action):
                getattr(seed, action)()


if __name__ == "__main__":
    main()
