# 词级时间轴生成（逐句合成版）：口播稿 → vo.mp3 + src/word_cues.json
# 元素出场时机从此「绑词」而不是手拍秒数（复用机制的核心）
import asyncio, json, os, re, subprocess, tempfile
import edge_tts

PILOT = r'C:\Users\jinx\Desktop\proj\xionganxinqu\juya-video\pilot_001_高铁'
VOICE = 'zh-CN-YunxiNeural'
paras = [ln.strip() for ln in open(os.path.join(PILOT, 'vo_text.txt'), encoding='utf-8').read().splitlines() if ln.strip()]

async def synth(text):
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text, VOICE, boundary='WordBoundary')
            words, audio = [], b''
            async for chunk in comm.stream():
                if chunk['type'] == 'audio':
                    audio += chunk['data']
                elif chunk['type'] == 'WordBoundary':
                    words.append({'text': chunk['text'], 't': chunk['offset'] / 1e7, 'd': chunk['duration'] / 1e7})
            if audio:
                return words, audio
        except Exception as e:
            print('  retry', attempt, str(e)[:60])
            await asyncio.sleep(1.5)
    raise SystemExit('合成失败: ' + text[:12])

def dur_of(audio):
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
        f.write(audio); p = f.name
    try:
        r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p],
                           capture_output=True, text=True)
        return float(r.stdout.strip())
    finally:
        os.unlink(p)

all_words, all_audio, offset, sents = [], b'', 0.0, []
for i, para in enumerate(paras):
    words, audio = asyncio.run(synth(para))
    d = dur_of(audio)
    for w in words:
        w['t'] += offset; w['sent'] = i
    all_words += words
    all_audio += audio
    sents.append({'i': i, 'text': para, 'a': offset, 'b': offset + d})
    print('句%d %.2f-%.2fs %s…' % (i, offset, offset + d, para[:10]))
    offset += d

open(os.path.join(PILOT, 'vo_new.mp3'), 'wb').write(all_audio)

# 只留有内容的词（去纯标点），并记录句内字符区间
cw = [w for w in all_words if re.search(r'[\w\u4e00-\u9fff]', w['text'])]
out = {'voice': VOICE, 'words': cw, 'sentences': sents}
json.dump(out, open(os.path.join(PILOT, 'v3_remotion', 'src', 'word_cues.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('总时长 %.2fs，内容词 %d 个' % (offset, len(cw)))

# 预览关键绑点（句内找短语首词）
def peek(phrase, si):
    joined = ''.join(w['text'] for w in cw if w['sent'] == si)
    k = joined.find(phrase)
    if k < 0:
        print('  %-10s 句%d 未命中' % (phrase, si)); return
    acc, hit = 0, None
    for w in cw:
        if w['sent'] != si: continue
        if acc == k: hit = w; break
        acc += len(w['text'])
    print('  %-10s 句%d  %.2fs' % (phrase, si, hit['t'] if hit else -1))
for ph, si in [('四十六列', 2), ('衡水南', 3), ('菏泽东', 3), ('商丘', 3), ('上海虹桥', 4), ('七小时二十三分', 4), ('第三条', 5), ('雄忻高铁', 6), ('津潍高铁', 6)]:
    peek(ph, si)
