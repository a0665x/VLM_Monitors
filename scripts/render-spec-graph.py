"""Build an offline evidence navigator from the current Graphify JSON only."""
import json, hashlib
from pathlib import Path
from datetime import datetime, timezone
out=Path(__file__).resolve().parents[1] / 'graphify-out'
raw=(out/'graph.json').read_bytes()
graph=json.loads(raw)
nodes=graph['nodes']
edges=graph.get('links',graph.get('edges',[]))
def category(n):
    f=n.get('source_file') or ''
    if f.startswith('tests/') or f=='scripts/validate-platform.cjs':return 3
    if f in {'README.md','spec/PRD.md','spec/TODO.md','spec/STRUCTURED_DECISIONS.md','spec/WEBUI_EXPERIENCE.md'}:return 0
    if f.endswith('.md') or f == 'spec/openapi-v1.json':return 1
    return 2
keys=['id','label','source_file','source_location','rationale','file_type','community_name']
ns=[{**{k:n.get(k) for k in keys},'group':category(n)} for n in nodes]
es=[{k:e.get(k) for k in ['source','target','relation','confidence','confidence_score','source_file','source_location','_origin']} for e in edges]
data=json.dumps([ns,es],ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
template=r'''<!doctype html>
<html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>VLM Monitor · 規格與實作</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f7f6;color:#142d33;font:15px/1.55 system-ui,sans-serif}
header{background:#123638;color:white}header>div,main,footer{width:min(1440px,94%);margin:auto}
header>div{padding:22px 0;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
h1,h2,h3,p{margin:0}h1{font-size:24px;letter-spacing:.01em}h2{font-size:21px}h3{font-size:15px}
a{color:#016a63;text-underline-offset:3px}header a{color:#c0f3e5}small,.sub{font-size:13px;color:#526b6e}header small{color:#c0d7d6}
main{display:grid;grid-template-columns:minmax(270px,30%) 1fr;gap:24px;padding:24px 0}
aside,section{min-width:0}input,button,select{font:inherit;color:inherit;background:white;border:1px solid #c5d3d1;padding:10px 12px;border-radius:7px}
input{width:100%}select{max-width:100%;padding:6px 10px}button{cursor:pointer;text-align:left}button:hover{background:#f1faf7;border-color:#5d9c92}
:focus-visible{outline:3px solid #dd820c;outline-offset:2px}button,small,a,code,h2{overflow-wrap:anywhere}button.current{background:#d8eee7;border-color:#378373}
.row{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap;margin:10px 0}
#list{overflow:auto;max-height:64vh;padding:4px;display:grid;gap:5px}button.line{display:block;width:100%;line-height:1.4}
button strong,button small{display:block}button strong{font-weight:600}button small{margin-top:4px}
#detail{background:white;border:1px solid #d4dfdc;padding:20px;border-radius:10px}
#detail p{margin:10px 0}#detail code{font-size:12px;color:#596e70}#detail small{color:#03665e;font-weight:650}
#groups{display:grid;grid-template-columns:1fr 1fr;gap:18px}article{min-width:0}article h3{margin:16px 0 10px;border-bottom:2px solid var(--c);padding:5px 0}
article button{border-left:3px solid var(--c);margin:7px 0}article small{font-size:12px}
footer{padding:14px 0 24px;border-top:1px solid #cedad9;color:#4c6364;font-size:13px;overflow-wrap:anywhere}
#prev{font-size:14px;padding:5px 12px}#prev:disabled{opacity:.5;cursor:default}
@media(max-width:800px){main,#groups{grid-template-columns:1fr}main{gap:12px}#list{max-height:29vh}header>div{padding:15px 0}h1{font-size:21px}#detail{padding:14px}}
</style>
<header><div><div><h1>VLM Monitor　規格與實作</h1><small>Graphify　·　@@COUNT@@ 個節點　·　@@EDGE@@ 筆關聯</small></div><nav><a href="../spec/PROJECT_MAP.md">專案導覽</a>　<a href="graph.html">全圖</a>　<a href="GRAPH_REPORT.md">分析報告</a></nav></div></header>
<main><aside><label for="search"><strong>搜尋節點</strong>　<small>按 / 聚焦，Esc 清空</small></label>
<input type="search" id="search" placeholder="例如 continuous_analysis 或錄影">
<div class="row"><select aria-label="篩選類別" id="category"><option value="-1">所有類別</option></select><small id="count" aria-live="polite"></small></div><div id="list"></div></aside>
<section><div id="detail" tabindex="-1" aria-live="polite"></div><div class="row"><strong id="related">直接關聯</strong><button id="prev">← 上一個節點</button></div><p class="sub">箭頭依原始關聯紀錄排列。相鄰測試可供查證，通過結果請另看測試紀錄。</p><div id="groups"></div></section></main>
<footer>索引快照　@@TIME@@ UTC　·　SHA-256　@@HASH@@<br>這是靜態視圖。請依 <a href="../spec/GRAPHIFY.md">維護指南</a> 執行 <code>graph_status.py --root "$PWD"</code> 核對檔案，再查詢目前的圖譜。</footer>
<script type="application/json" id="payload">@@DATA@@</script>
<script>
const [nodes,edges]=JSON.parse(document.querySelector('#payload').textContent);
const byId=new Map(nodes.map(n=>[n.id,n])), q=id=>document.getElementById(id), adj=new Map(nodes.map(n=>[n.id,[]]));
edges.forEach((e,i)=>{adj.get(e.source).push(i);if(e.target!==e.source)adj.get(e.target).push(i)});
const cats=['產品與決策','規格與文件','程式與頁面','測試'],colors=['#b47b22','#188679','#4375ad','#8562a6'];
const search=q('search'),filter=q('category'),trail=[];let active='',matches=[];
const title=n=>n.label||n.id;
const src=n=>(n.source_file||'外部參照')+(n.source_location?' · '+n.source_location:'');
const order=n=>n.source_file==='spec/PROJECT_MAP.md'&&n.file_type==='document'?-1:n.file_type==='document'?0:n.group+1;
nodes.sort((a,b)=>order(a)-order(b)||adj.get(b.id).length-adj.get(a.id).length);
cats.forEach((c,i)=>filter.add(new Option(c,i)));
const add=(parent,tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el};
function line(p,n,edgeIndex){
 const b=add(p,'button','');b.className='line'+(active===n.id?' current':'');b.dataset.node=n.id;
 add(b,'strong',title(n));add(b,'small',src(n));
 if(edgeIndex!==undefined){const e=edges[edgeIndex];b.dataset.edge=edgeIndex;add(b,'small',(e.source===active?'→ ':'← ')+e.relation+' · '+e.confidence+' '+e.confidence_score);add(b,'small',src(e)+' · '+(e._origin||'graph'))}
 b.onclick=()=>choose(n.id);return b
}
function list(){
 const terms=search.value.trim().toLowerCase().split(/\s+/);
 matches=nodes.filter(n=>(filter.value==='-1'||n.group===+filter.value)&&terms.every(t=>[n.id,n.label,n.source_file,n.rationale].join(' ').toLowerCase().includes(t)));
 q('count').textContent=matches.length+' 個結果';const p=q('list');p.replaceChildren();if(!matches.length)add(p,'p','沒有符合的節點，請改用檔名或符號。');
 matches.forEach(n=>line(p,n))
}
function choose(id,push=true,focus=true){
 if(!byId.has(id))return;if(active&&push&&active!==id)trail.push(active);active=id;
 const n=byId.get(id),p=q('detail');p.replaceChildren();p.dataset.node=id;
 add(p,'small',cats[n.group]+'　/　'+(n.community_name||'Graphify'));add(p,'h2',title(n));add(p,'code',id);
 if(n.rationale)add(p,'p',n.rationale);
 if(n.source_file&&!/^(\/|[a-z]+:)|(^|\/)\.\.(\/|$)/i.test(n.source_file)){const a=add(add(p,'p',''),'a',src(n)+' ↗');a.href='../'+n.source_file.split('/').map(encodeURIComponent).join('/');a.target='_blank';a.rel='noopener'}
 q('related').textContent='直接關聯 · '+adj.get(id).length;q('prev').disabled=!trail.length;
 q('groups').replaceChildren();cats.forEach((c,i)=>{
 const items=adj.get(id).map(k=>{const e=edges[k];return [byId.get(e.source===id?e.target:e.source),k]}).filter(([m])=>m.group===i);
 if(!items.length)return;const group=add(q('groups'),'article','');group.style.setProperty('--c',colors[i]);add(group,'h3',c+' · '+items.length);
 items.forEach(([m,k])=>line(group,m,k))});
 document.querySelectorAll('#list button').forEach(b=>b.classList.toggle('current',b.dataset.node===id));
 if(focus){p.focus({preventScroll:true});p.scrollIntoView({block:'nearest'})}
}
q('prev').onclick=()=>choose(trail.pop(),false);search.oninput=list;filter.onchange=list;
document.addEventListener('keydown',e=>{if(e.key==='/'&&e.target!==search){e.preventDefault();search.focus()}if(e.key==='Escape'){search.value='';filter.value='-1';list();search.focus()}if(e.key==='Enter'&&e.target===search&&matches.length)choose(matches[0].id)});
list();choose(byId.has('spec_project_map_doc')?'spec_project_map_doc':nodes[0].id,false,false)
</script></html>'''
stamp=datetime.fromtimestamp((out/'graph.json').stat().st_mtime,timezone.utc).strftime('%Y-%m-%d %H:%M')
html=template.replace('@@COUNT@@',str(len(ns))).replace('@@EDGE@@',str(len(es))).replace('@@TIME@@',stamp).replace('@@HASH@@',hashlib.sha256(raw).hexdigest()[:16]).replace('@@DATA@@',data)
temp=out/'spec-graph.html.tmp';temp.write_text(html);temp.replace(out/'spec-graph.html')
print('spec-graph.html:',len(ns),len(es))
