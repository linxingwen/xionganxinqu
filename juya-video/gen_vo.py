# 通用词级时间轴生成器：python gen_vo.py <pilot目录>
# 读 <dir>/vo_text.txt（每行一句）→ 写 <dir>/vo.mp3 + <dir>/remotion/src/word_cues.json
# 词级时间戳来自 edge-tts WordBoundary 事件（boundary='WordBoundary'），逐句合成保证边界精确
import asyncio, json, os, re, subprocess, sys, tempfile
import edge_tts

VOICE = 'zh-CN-YunxiNeural'

def synth(text):
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text, VOICE, boundary='WordBoundary')
            words, audio = [], b''
            async def collect():
                nonlocal words, audio
                async for chunk in comm.stream():
                    if chunk['type'] == 'audio':
                        audio += chunk['data']
                    elif chunk['type'] == 'WordBoundary':
                        words.append({'text': chunk['text'], 't': chunk['offset'] / 1e7, 'd': chunk['duration'] / 1e7})
            asyncio.run(collect())
            if audio:
                return words, audio
        except Exception as e:
            print('  retry', attempt, str(e)[:60], flush=True)
            import time; time.sleep(1.5)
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

def main(pilot_dir):
    text_file = os.path.join(pilot_dir, 'vo_text.txt')
    paras = [ln.strip() for ln in open(text_file, encoding='utf-8').read().splitlines() if ln.strip()]
    all_words, all_audio, offset, sents = [], b'', 0.0, []
    for i, para in enumerate(paras):
        words, audio = synth(para)
        d = dur_of(audio)
        for w in words:
            w['t'] += offset; w['sent'] = i
        all_words += words
        all_audio += audio
        sents.append({'i': i, 'text': para, 'a': round(offset, 3), 'b': round(offset + d, 3)})
        print('句%d %.2f-%.2fs %s…' % (i, offset, offset + d, para[:12]), flush=True)
        offset += d
    open(os.path.join(pilot_dir, 'vo.mp3'), 'wb').write(all_audio)
    cw = [w for w in all_words if re.search(r'[\w\u4e00-\u9fff]', w['text'])]
    out_dir = os.path.join(pilot_dir, 'remotion', 'src')
    os.makedirs(out_dir, exist_ok=True)
    json.dump({'voice': VOICE, 'words': cw, 'sentences': sents},
              open(os.path.join(out_dir, 'word_cues.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('总时长 %.2fs，内容词 %d 个 → %s' % (offset, len(cw), os.path.join(out_dir, 'word_cues.json')))

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
