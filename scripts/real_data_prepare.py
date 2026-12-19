"""Build the local dataset from supplied books and an explicitly reviewed reading selection.

The reviewed selection travels with the local data package, not with the public repository.
No OCR output is automatically promoted to a scored question.
"""
import copy
import hashlib
import json
import re
import zipfile
from pathlib import Path

import pymupdf
from docx import Document
from openpyxl import Workbook

from real_data import uid, write
from real_data_curriculum import GLOSSARY, GRAMMAR, LISTENING_FACTS


def source(file, **details):
    return {'file': file, **details}


def mc(key, content, correct, wrong, origin):
    choices = [correct, *wrong.split('|')]
    rotation = int(hashlib.sha256(key.encode()).hexdigest()[:2], 16) % len(choices)
    choices = choices[rotation:] + choices[:rotation]
    return {'key': key, 'questionType': 'SINGLE_CHOICE', 'content': content, 'points': 1,
            'options': [{'optionId': uid(key + '/' + text), 'text': text} for text in choices],
            'correctOptionId': uid(key + '/' + correct), 'source': origin,
            'explanation': 'Đáp án được đối chiếu với đoạn nguồn hoặc quy tắc ngữ pháp trong bài.'}


def comprehension(key, text, facts, origin):
    questions = []
    for i, (prompt, correct, wrong) in enumerate(facts):
        questions.append(mc(f'{key}/q{i+1}', 'Read the passage and answer.\n\n' + text + '\n\n' + prompt,
                            correct, wrong, {'kind': 'authored-from-source', 'reference': origin}))
    # These are lexical retrieval exercises, with the exact source passage supplied.
    sentences = re.split(r'(?<=[.!?])\s+', re.sub(r'\b[MW][12]?:\s*', '', text))
    used = set()
    for sentence in sentences:
        words = re.findall(r'\b[a-zA-Z]{5,}\b', sentence)
        words = [w for w in words if w.lower() not in used and w.lower() not in ('which', 'there', 'these', 'those')]
        if not words: continue
        word = words[-1]; used.add(word.lower())
        blank = re.sub(r'\b' + re.escape(word) + r'\b', '____', sentence, count=1)
        distractors = [x for x in ('warehouse', 'passport', 'cafeteria', 'timetable') if x.lower() != word.lower()][:3]
        n = len(questions) + 1
        questions.append(mc(f'{key}/q{n}', 'Use the exact wording of the passage.\n\n' + text +
                            '\n\nComplete this sentence: ' + blank, word, '|'.join(distractors),
                            {'kind': 'authored-source-cloze', 'reference': origin}))
        if len(questions) == 6: break
    if len(questions) != 6: raise ValueError('Need three complete source sentences: ' + key)
    return questions


def transcripts(path):
    doc = pymupdf.open(path)
    pages = [page.get_text() for page in doc]
    text = '\n'.join(pages)
    text = re.sub(r'Downloaded by[^\n]*|lOMoARcPSD[^\n]*|Transcript & Answer Key|Listening  Comprehension', '', text)
    text = re.sub(r'(?m)^\s*\d{1,2}\s*$', '', text)
    text = text[text.index('PART 3'):]
    parts = re.split(r'PART\s+([34])\s+', text)
    selected = []
    starts = {3: [73, 80, 87, 94], 4: [102, 109, 116, 123]}
    for pi in range(1, len(parts), 2):
        part = int(parts[pi]); units = re.split(r'UNIT\s+(0[1-4])\s+', parts[pi + 1])
        for ui in range(1, len(units), 2):
            unit = int(units[ui]); checks = re.split(r'Checkup\s+(\d)\s*\n', units[ui + 1])
            for ci in range(1, len(checks), 2):
                check = int(checks[ci])
                if check > 2: continue
                passage = checks[ci + 1].split('Step-by-Step Practice Test')[0].split('Mini-Test:')[0]
                passage = re.sub(r'\s+', ' ', passage).strip().replace('family- owned', 'family-owned')
                if '\ufffd' in passage: raise ValueError('Corrupt transcript extraction')
                selected.append((passage, source(path.name, part=part, unit=unit, checkup=check,
                                                 track=starts[part][unit - 1] + check - 1)))
    assert len(selected) == 16
    return selected


def prepare(source_dir, out):
    out.mkdir(parents=True, exist_ok=True)
    reviewed = out / 'reviewed-reading.json'
    if not reviewed.exists():
        raise ValueError('Missing reviewed-reading.json: use the delivered local data package. Raw OCR is not a reviewed source.')
    reading = json.loads(reviewed.read_text(encoding='utf-8'))
    assert len(reading) == 16
    transcript = source_dir / 'toeic-upgrade-transcripts-listening-comprehension-question-practice.pdf'
    book = source_dir / 'AUDIO FILE-TOEIC UPGRADE/English Course 3/TOEIC UPGRADE 2021.pdf'
    archive = book.parent / 'AUDIO FILE-TOEIC UPGRADE-20220819T112321Z-001.zip'
    listening = transcripts(transcript)
    media = out / 'media'; media.mkdir(exist_ok=True)
    tracks = []
    with zipfile.ZipFile(archive) as z:
        for entry in z.infolist():
            match = re.fullmatch(r'(?:[^/]+/)*Track(\d+)\.mp3', entry.filename, re.I)
            if not match: continue
            n = int(match[1]); raw = z.read(entry)
            filename = f'track-{n:03}.mp3'; target = media / filename
            if not target.exists() or target.read_bytes() != raw: target.write_bytes(raw)
            tracks.append({'track': n, 'file': filename, 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest(),
                           'sourceEntry': entry.filename})
    assert {x['track'] for x in tracks} == set(range(1, 131))
    glossary = []
    for line in GLOSSARY.strip().splitlines():
        word, meaning, example = line.split('|')
        glossary.append({'word': word, 'meaning': meaning, 'example': example, 'phonetic': None,
                         'source': {'kind': 'original-curated-gloss-and-example'}})
    data = {'schemaVersion': 1, 'datasetVersion': 'toeic-functional-v1',
            'notice': 'Source-based study content; authored practice questions. Learners and activity are simulated. Not an official TOEIC test.',
            'courses': [], 'modules': [], 'lessons': [], 'assessments': []}
    owners = {'courses': [], 'levels': []}
    for c, name in enumerate(['TOEIC Upgrade - Listening', 'TOEIC Upgrade - Grammar', 'TOEIC Upgrade - Reading']):
        key = f'course-{c+1}'; levels = [{'levelId': uid(key + '/level/' + str(i)), 'courseId': uid(key), 'name': label}
                                       for i, label in enumerate(['Cơ bản', 'Trung cấp', 'Nâng cao'])]
        course = {'key': key, 'courseId': uid(key), 'name': name, 'levels': levels}
        data['courses'].append(course); owners['courses'].append({'courseId': uid(key), 'name': name}); owners['levels'].extend(levels)
        for m in range(4):
            data['modules'].append({'key': f'{key}/module-{m+1}', 'courseKey': key,
                                    'title': f'RD {c+1}.{m+1} - {name.split(" - ")[-1]}', 'orderNo': m+1})
        for i in range(16):
            lk = f'{key}/lesson-{i+1:02}'
            if c == 0:
                text, origin = listening[i]; title, facts = LISTENING_FACTS[i]
                questions = comprehension(lk, text, facts, origin)
                contents = [{'key': lk + '/audio', 'type': 'LISTENING', 'title': title,
                             'text': 'Nghe audio, sau đó đọc bản chép lời để đối chiếu.\n\n' + text,
                             'resourceUrl': f'/seed-media/toeic-upgrade/track-{origin["track"]:03}.mp3'}]
            elif c == 1:
                title, rule, examples = GRAMMAR[i]
                origin = {'kind': 'original-instruction-and-examples', 'topicReference': book.name + ' Parts 5-6',
                          'topic': title, 'note': 'Original grammar instruction and examples, not publisher questions.'}
                text = rule + '\n\n' + '\n'.join(s.replace('___', answer) for s, answer, _ in examples)
                questions = []
                for j, (sentence, answer, wrong) in enumerate(examples):
                    questions.append(mc(lk + f'/q{j+1}', 'Choose the grammatically correct answer.\n' + sentence,
                                        answer, wrong, origin))
                for j, (sentence, answer, wrong) in enumerate(examples):
                    correct = j != 1
                    sample = sentence.replace('___', answer if correct else wrong.split('|')[0])
                    questions.append({'key': lk + f'/q{j+4}', 'questionType': 'TRUE_FALSE',
                                      'content': 'Is this sentence grammatically correct?\n' + sample,
                                      'points': 1, 'correctAnswer': correct, 'source': origin,
                                      'explanation': rule})
                contents = [{'key': lk + '/grammar', 'type': 'GRAMMAR', 'title': title, 'text': text, 'resourceUrl': None}]
            else:
                r = reading[i]; title = r['title']; text = r['text']
                origin = source(book.name, pdfPage=r['page'], kind='reviewed-excerpt',
                                note='Selected excerpt; line wrapping and punctuation normalized; omitted text is not reconstructed.')
                questions = comprehension(lk, text, r['facts'], origin)
                contents = [{'key': lk + '/reading', 'type': 'READING', 'title': title, 'text': text, 'resourceUrl': None}]
            words_in_text = [v for v in glossary if re.search(r'\b' + re.escape(v['word']) + r'\b', text, re.I)]
            selected = words_in_text[:10]
            for offset in range(len(glossary)):
                if len(selected) >= 10: break
                v = glossary[(i * 7 + c * 30 + offset) % len(glossary)]
                if v not in selected: selected.append(v)
                if len(selected) == 10: break
            lesson = {'key': lk, 'courseKey': key, 'moduleKey': f'{key}/module-{i//4+1}',
                      'title': f'RD {c+1}.{i+1:02} - {title}', 'orderNo': i % 4 + 1,
                      'published': i < 15, 'text': text, 'source': origin, 'contents': contents,
                      'introduction': 'Nội dung học từ nguồn ghi trong bộ dữ liệu. Bài tập được biên soạn cho thực hành; '
                                      'không phải đề thi TOEIC chính thức. Từ vựng gồm từ trong bài và từ mở rộng liên quan.\n\n' + title,
                      'vocabulary': selected}
            data['lessons'].append(lesson)
            data['assessments'].append({'key': lk + '/exercise', 'courseKey': key, 'lessonKey': lk,
                'title': lesson['title'] + ' - Exercise', 'type': 'EXERCISE', 'timeLimitSeconds': None, 'questions': questions})
        pool = [q for a in data['assessments'] if a['courseKey'] == key for q in a['questions']]
        for j, (kind, count, seconds, start) in enumerate([('QUIZ', 10, 600, 0), ('QUIZ', 10, 600, 24), ('TEST', 30, 1800, 48)]):
            ak = key + f'/review-{j+1}'
            questions = []
            for n, q in enumerate(pool[start:start+count]):
                q = copy.deepcopy(q); q['key'] = ak + f'/q{n+1}'; questions.append(q)
            data['assessments'].append({'key': ak, 'courseKey': key, 'lessonKey': None,
                'title': f'RD {c+1} - {kind} {j+1}', 'type': kind, 'timeLimitSeconds': seconds, 'questions': questions})
    write(out / 'seed-data.json', data)
    write(out / 'course-levels.json', owners)
    sources = {'localSources': [{'name': p.name, 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in (book, transcript, archive)],
               'webReferences': [
                   {'url': 'https://www.ets.org/toeic/about/listening-reading.html', 'use': 'Official structure; no sample questions copied'},
                   {'url': 'https://www.iibc-global.org/english/toeic/test/lr/about/format.html', 'use': 'Part descriptions and item counts'},
                   {'url': 'https://learnenglish.britishcouncil.org/grammar', 'use': 'Access returned HTTP 403; no content used'},
                   {'url': 'https://tatoeba.org/en/downloads', 'use': 'Reuse policy researched; no Tatoeba sentences imported in v1'}],
               'audio': sorted(tracks, key=lambda x: x['track']),
               'coverage': '16 selected Part 3/4 checkups; 16 grammar topics; 16 reviewed reading excerpts. All 130 tracks inventoried.',
               'answerPolicy': 'Authored and source-checked; not presented as official publisher answer keys.'}
    write(out / 'sources.json', sources)
    exports = out / 'imports'; exports.mkdir(exist_ok=True)
    for lesson in data['lessons']:
        name = lesson['key'].replace('/', '-')
        workbook = Workbook(); sheet = workbook.active; sheet.title = 'VOCABULARY'
        sheet.append(['word', 'meaning', 'example', 'phonetic'])
        for v in lesson['vocabulary']: sheet.append([v[k] for k in ('word', 'meaning', 'example', 'phonetic')])
        workbook.save(exports / (name + '.xlsx'))
    doc = Document(); doc.add_paragraph('RD Manual import - Office correspondence', style='Title')
    doc.add_paragraph(data['lessons'][32]['text']); doc.save(exports / 'lesson-valid.docx')
    workbook = Workbook(); sheet = workbook.active; sheet.title = 'VOCABULARY'
    sheet.append(['word', 'meaning', 'example', 'phonetic']); sheet.append(['', 'thiếu từ', '', ''])
    workbook.save(exports / 'vocabulary-invalid.xlsx')
    doc = Document(); doc.add_paragraph('Missing required Title style'); doc.save(exports / 'lesson-invalid.docx')
