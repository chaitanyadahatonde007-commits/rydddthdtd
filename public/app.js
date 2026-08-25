const $ = s => document.querySelector(s);
let state;
async function api(url, options={}) { const r = await fetch(url,{headers:{'Content-Type':'application/json'},...options}); const data=await r.json(); if(!r.ok) throw new Error(data.error||'Something went wrong'); return data; }
function esc(v=''){return String(v).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
function render(){
 $('#projectCount').textContent=state.projects.length;
 $('#chips').innerHTML=Object.entries(state.integrations).map(([k,on])=>`<span class="chip ${on?'on':''}">${on?'●':'○'} ${k}</span>`).join('');
 $('#researchGrid').innerHTML=state.research.map(x=>`<article class="research-card"><div class="source"><span>${esc(x.source)}</span><span class="signal">${esc(x.signal)}</span></div><h4>${esc(x.title)}</h4><p>${esc(x.note)}</p></article>`).join('');
 $('#projectGrid').innerHTML=state.projects.map(x=>`<article class="project"><div class="project-top"><span>${esc(x.format)}</span><span class="score">${x.score||'—'} ${x.score?'SCORE':''}</span></div><div class="project-body"><h4>${esc(x.title)}</h4><p>${esc(x.hook||'A focused production brief is ready to develop into an original story.')}</p><div class="project-foot"><span class="status">${esc(x.status)} · ${esc(x.createdAt)}</span><div class="actions"><button onclick="generate('${x.id}')">Develop</button><button onclick="renderProject('${x.id}')">Render</button><button onclick="approve('${x.id}')">Approve</button></div></div></div></article>`).join('');
}
async function refresh(){state=await api('/api/state');render()}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3100)}
function openComposer(){$('#modal').classList.add('show');$('#topic').focus()} function closeComposer(){$('#modal').classList.remove('show')}
async function createProject(e){e.preventDefault();try{await api('/api/projects',{method:'POST',body:JSON.stringify({topic:$('#topic').value,format:$('#format').value})});closeComposer();e.target.reset();await refresh();toast('Production brief created. Research it, then develop it.')}catch(err){toast(err.message)}}
async function runResearch(e){e.preventDefault();const b=e.target.querySelector('button');b.textContent='Searching…';try{const r=await api('/api/research',{method:'POST',body:JSON.stringify({query:$('#researchQuery').value})});state.research=r.results;render();toast(r.live?'Live research complete. Validate all findings.':'Offline research brief generated. Add Tavily for live web results.')}catch(err){toast(err.message)}finally{b.innerHTML='Search <span>↗</span>'}}
async function generate(id){try{toast('Developing an editorial package…');await api(`/api/projects/${id}/generate`,{method:'POST',body:'{}'});await refresh();toast('Editorial package ready for fact-checking.')}catch(err){toast(err.message)}}
async function renderProject(id){try{await api(`/api/projects/${id}/render`,{method:'POST',body:'{}'});await refresh();toast('Render package queued. It will return for review shortly.');setTimeout(refresh,2700)}catch(err){toast(err.message)}}
async function approve(id){if(!confirm('Confirm you have reviewed rights, facts, audience fit, and disclosure needs.'))return;try{const r=await api(`/api/projects/${id}/publish`,{method:'POST',body:JSON.stringify({confirmation:'I APPROVE'})});await refresh();toast(r.message)}catch(err){toast(err.message)}}
refresh().catch(err=>toast(err.message));
