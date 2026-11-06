"""외부 배포판(Vercel + Supabase) index.html 만들기: 앱 코드 + platform_vercel.js"""
import re, sys, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
css = open('style.css').read()
parts = {f: open(f).read() for f in ['engine.js', 'app1.js', 'app2.js', 'app3.js', 'app4.js']}

def rep(f, a, b, required=True):
    if a not in parts[f]:
        if required: sys.exit(f'patch not found in {f}: {a[:60]}')
        return
    parts[f] = parts[f].replace(a, b)

parts['engine.js'] = parts['engine.js'].replace('if (typeof module !== "undefined") module.exports', 'if (false) module.exports')
# 아티팩트용 시작 코드는 빼고, platform_vercel.js 가 시작한다
a4 = parts['app4.js']
i = a4.index('(function init() {')
parts['app4.js'] = a4[:i] + a4[a4.index('})();', i) + len('})();'):]
# 표시 문구 · 시간 제한
rep('app2.js', 'withTimeout(sample(prompt, { signal: ctrl.signal, modelTier: "default" }), 15000, ctrl)', 'withTimeout(sample(prompt, { signal: ctrl.signal, modelTier: "default" }), 25000, ctrl)')
rep('app2.js', '${a.source === "claude" ? "Claude가 작성" : "규칙 기반 설명"}', '${a.source === "claude" ? "AI가 작성" : "규칙 기반 설명"}')
rep('app2.js', '(최대 15초)', '(최대 25초)')
rep('app3.js', '}] }), 15000, ctrl);', '}] }), 35000, ctrl);')
rep('app3.js', '${ui.aiMode === "claude" ? "Claude 연결됨 · 조정은 규칙 엔진 도구로" : ui.aiMode === "rule" ? "규칙 기반 코치 (Claude 미연결)" : "연결 확인 중…"}',
    '${ui.aiMode === "claude" ? `AI 연결됨 (${CFG.model}) · 조정은 규칙 엔진 도구로` : ui.aiMode === "rule" ? "규칙 기반 코치 (AI 미연결)" : "연결 확인 중…"}')
rep('app3.js', '${m.src === "claude" ? "Claude" : "규칙 기반 코치"}', '${m.src === "claude" ? "AI 코치" : "규칙 기반 코치"}')
rep('app3.js', '<b>${ui.aiMode === "claude" ? "Claude" : ui.aiMode === "rule" ? "규칙 기반 (미연결)" : "확인 중"}</b>', '<b>${ui.aiMode === "claude" ? CFG.model : ui.aiMode === "rule" ? "규칙 기반 (미연결)" : "확인 중"}</b>')
rep('app3.js', '<b>${memoryOnly ? "이 탭에서만 (저장소 막힘)" : "이 브라우저"}</b>', '<b>${DB.session && DB.session.demo ? "데모 (이 브라우저에만)" : sb ? "Supabase (내 계정)" : "이 브라우저"}</b>')
rep('app1.js', '카카오 계정 인증을 마쳤어요 (테스트). 약관에 동의하면 시작할 수 있어요.', '약관에 동의하면 카카오 로그인 화면으로 이동해요.')
rep('app1.js', '테스트 기간에는 이메일 인증을 생략해요.', '가입 정보는 암호화된 연결로 Supabase에 저장돼요.')

js = '\n'.join(parts[f] for f in ['engine.js', 'app1.js', 'app2.js', 'app3.js', 'app4.js']) + '\n' + open('platform_vercel.js').read()
html = f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#f6f8fc"><title>모아플랜 | AI 자산 설계도</title>
<meta name="description" content="소득·지출·자산·투자 성향으로 월급 배분과 자산 비중을 설계도 한 장으로.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
<style>{css}</style></head><body><div id="app"><div style="min-height:100vh;display:grid;place-items:center;color:#98A3B8;font-size:14px">모아플랜을 불러오는 중…</div></div><div id="modal-root"></div>
<script>
{js}
</script></body></html>'''
import os
os.makedirs('../public', exist_ok=True)
open('../public/index.html', 'w').write(html)
print('ok', len(html))
