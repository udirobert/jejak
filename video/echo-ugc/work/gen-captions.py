import json

groups = json.load(open('/Users/udingethe/Dev/products/jejak/video/echo-ugc/assets/groups.json'))

groups_html = []
tl_lines = []
for gi, g in enumerate(groups):
    gid = f'cap-g{gi}'
    big = ' cap-big' if g.get('big') else ''
    spans = []
    for wi, w in enumerate(g['words']):
        wid = f'cap-g{gi}-w{wi}'
        spans.append(f'<span class="cw" id="{wid}">{w["word"]}</span>')
    groups_html.append(
        f'      <div class="cap-group{big}" id="{gid}" style="opacity:0">' + '\n        '.join(spans) + '</div>'
    )

n = len(groups)
for gi, g in enumerate(groups):
    gid = f'cap-g{gi}'
    start = max(0.05, g['start'] - 0.06)
    nxt = max(0.05, groups[gi+1]['start'] - 0.06) if gi+1 < n else g['end'] + 0.5
    tl_lines.append(f'  tl.set("#{gid}", {{ opacity: 1, visibility: "visible" }}, {start:.3f});')
    tl_lines.append(f'  tl.fromTo("#{gid}", {{ scale: 0.94 }}, {{ scale: 1, duration: 0.12, ease: "power2.out" }}, {start:.3f});')
    for wi, w in enumerate(g['words']):
        wid = f'cap-g{gi}-w{wi}'
        ws = max(w['start'], start)
        tl_lines.append(f'  tl.set("#{wid}", {{ color: "#ffe83d", scale: 1.14 }}, {ws:.3f});')
        tl_lines.append(f'  tl.to("#{wid}", {{ scale: 1.0, duration: 0.18, ease: "power2.out" }}, {ws + 0.02:.3f});')
        tl_lines.append(f'  tl.set("#{wid}", {{ color: "#ffffff" }}, {max(w["end"], ws+0.05):.3f});')
    end = min(nxt, g['end'] + 0.5)
    tl_lines.append(f'  tl.set("#{gid}", {{ opacity: 0, visibility: "hidden" }}, {end:.3f});')

html = '''<template>
  <style>
    @font-face {
      font-family: "Archivo Black";
      src: url("assets/fonts/ArchivoBlack.ttf");
    }
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .cap-group {
      position: absolute;
      left: 0;
      right: 0;
      top: 1060px;
      text-align: center;
      font-family: "Archivo Black", sans-serif;
      font-size: 58px;
      line-height: 1.25;
      color: #ffffff;
      visibility: hidden;
      overflow: visible;
      padding: 0 120px;
      text-shadow:
        0 0 12px rgba(0,0,0,0.9),
        3px 3px 0 rgba(0,0,0,0.85),
        -3px 3px 0 rgba(0,0,0,0.85),
        3px -3px 0 rgba(0,0,0,0.85),
        -3px -3px 0 rgba(0,0,0,0.85);
    }
    .cap-big {
      top: 780px;
      font-size: 92px;
      color: #7dff9a;
      text-shadow:
        0 0 22px rgba(0,0,0,0.95),
        5px 5px 0 rgba(0,0,0,0.9),
        -5px 5px 0 rgba(0,0,0,0.9),
        5px -5px 0 rgba(0,0,0,0.9),
        -5px -5px 0 rgba(0,0,0,0.9);
    }
    .cw {
      display: inline-block;
      margin: 0 10px;
      transform-origin: center bottom;
      overflow: visible;
    }
  </style>
  <div id="root" data-composition-id="captions">
__GROUPS__
  </div>
  <script>
  const tl = gsap.timeline({ paused: true });
__TL__
    window.__timelines["captions"] = tl;
  </script>
</template>
'''
html = html.replace('__GROUPS__', '\n'.join(groups_html))
html = html.replace('__TL__', '\n'.join(tl_lines))
open('/Users/udingethe/Dev/products/jejak/video/echo-ugc/compositions/captions.html', 'w').write(html)
print('captions.html written,', len(groups), 'groups,', len(tl_lines), 'tl lines')
