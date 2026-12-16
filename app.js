const cfg=window.APP_CONFIG||{};
const validConfig=cfg.SUPABASE_URL&&!cfg.SUPABASE_URL.includes("YOUR-PROJECT")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
let sb=null,user=null,profile=null,currentPage="dashboard",editing=null;
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast=m=>{let t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)};
const tables={school:"schools",class:"school_classes",staff:"staff",note:"school_notes"};
const defs={
 school:[["name","اسم المدرسة","text",1],["stage","المرحلة التعليمية","select",["ابتدائية","إعدادية","ثانوية","مختلطة","أخرى"]],["area","المنطقة / القطاع","text"],["manager_name","اسم المدير","text"],["address","العنوان","text"],["phone","رقم التواصل","text"]],
 class:[["school_id","المدرسة","school",1],["grade","الصف","text",1],["section","الشعبة","text",1],["boys","عدد الذكور","number"],["girls","عدد الإناث","number"],["notes","ملاحظات","textarea"]],
 staff:[["school_id","المدرسة","school",1],["full_name","اسم الموظف","text",1],["category","فئة الكادر","select",["إداري","تدريسي","خدمي"]],["job_title","الصفة الوظيفية","text"],["specialty","الاختصاص / المادة","text"],["qualification","المؤهل العلمي","text"],["hours","عدد الساعات","number"],["notes","ملاحظات","textarea"]],
 note:[["school_id","المدرسة","school"],["note_date","التاريخ","date"],["title","عنوان الملاحظة","text"],["body","نص الملاحظة","textarea",1]]
};
let cache={schools:[],school_classes:[],staff:[],school_notes:[]};
function showLogin(msg=""){ $("#login").hidden=false;$("#app").hidden=true;$("#loginMsg").textContent=msg}
function showApp(){ $("#login").hidden=true;$("#app").hidden=false;$("#userEmail").textContent=user.email||"";loadPage("dashboard")}
async function init(){
 if(!validConfig){showLogin("يرجى إعداد رابط Supabase ومفتاح anon في ملف config.js أولاً.");return}
 sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
 const {data:{session}}=await sb.auth.getSession();
 if(session){user=session.user;await loadProfile();showApp()}else showLogin();
 sb.auth.onAuthStateChange(async(_event,session)=>{if(session){user=session.user;await loadProfile();showApp()}else{user=null;profile=null;showLogin()}});
}
async function loadProfile(){let {data,error}=await sb.from("profiles").select("*").eq("id",user.id).single();if(error){console.error(error);profile=null}else profile=data}
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();if(!sb){showLogin("إعداد الاتصال بقاعدة البيانات أولاً.");return}$("#loginMsg").textContent="جارٍ تسجيل الدخول...";let {error}=await sb.auth.signInWithPassword({email:$("#email").value,password:$("#password").value});if(error)$("#loginMsg").textContent="تعذر تسجيل الدخول: "+error.message});
$("#logout").addEventListener("click",async()=>{await sb.auth.signOut()});
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>loadPage(b.dataset.page)));
async function fetchAll(){
 for(const t of Object.keys(cache)){let q=sb.from(t).select("*").order(t==="schools"?"name":t==="staff"?"full_name":"created_at",{ascending:true});let {data,error}=await q;if(error)throw error;cache[t]=data||[]}
}
function schoolName(id){return cache.schools.find(s=>s.id===id)?.name||"—"}
function header(title,desc,button=""){ $("#pageHead").innerHTML=`<div><h2>${title}</h2><p>${desc}</p></div><div class="actions">${button}</div>`}
function metric(label,val){return `<div class="card"><small>${label}</small><strong>${val}</strong></div>`}
function table(headers,rows){return rows.length?`<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}<th>إجراءات</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`:`<div class="empty">لا توجد سجلات حتى الآن.</div>`}
function rowActions(table,id){return `<td><button class="edit" data-edit="${table}:${id}">تعديل</button><button class="delete" data-delete="${table}:${id}">حذف</button></td>`}
function bindRows(){document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{let [t,id]=b.dataset.edit.split(":");let kind=({schools:"school",school_classes:"class",staff:"staff",school_notes:"note"})[t]||t;openForm(kind,id)});document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>removeRecord(...b.dataset.delete.split(":")))}
async function loadPage(p){
 currentPage=p;document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===p));
 try{await fetchAll();renderPage()}catch(e){$("#content").innerHTML=`<div class="panel">تعذر تحميل البيانات: ${esc(e.message)}<p>تحقق من إعداد قاعدة البيانات والصلاحيات في Supabase.</p></div>`}
}
function renderPage(){
 let c=$("#content"),totalB=cache.school_classes.reduce((n,x)=>n+Number(x.boys||0),0),totalG=cache.school_classes.reduce((n,x)=>n+Number(x.girls||0),0);
 if(currentPage==="dashboard"){
 header("لوحة التحكم","ملخص مركزي لمدارس المنطقة التعليمية");
 c.innerHTML=`<div class="cards">${metric("عدد المدارس",cache.schools.length)}${metric("إجمالي الطلاب",totalB+totalG)}${metric("الطلاب الذكور",totalB)}${metric("الطالبات الإناث",totalG)}</div><div class="grid2"><section class="panel"><h3>الكادر المدرسي</h3><div class="cards" style="grid-template-columns:repeat(3,1fr)">${metric("إداري",cache.staff.filter(x=>x.category==="إداري").length)}${metric("تدريسي",cache.staff.filter(x=>x.category==="تدريسي").length)}${metric("خدمي",cache.staff.filter(x=>x.category==="خدمي").length)}</div></section><section class="panel"><h3>أحدث الملاحظات</h3>${cache.school_notes.slice(0,4).map(n=>`<div class="note"><b>${esc(n.title||"ملاحظة")} · ${esc(schoolName(n.school_id))}</b><p>${esc(n.body)}</p></div>`).join("")||'<div class="empty">لا توجد ملاحظات.</div>'}</section></div><section class="panel"><h3>المدارس</h3>${table(["اسم المدرسة","المرحلة","المنطقة","المدير"],cache.schools.slice(0,8).map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.stage)}</td><td>${esc(s.area)}</td><td>${esc(s.manager_name)}${rowActions("schools",s.id)}</tr>`))}</section>`;
 }else if(currentPage==="schools"){
 header("إدارة المدارس","إضافة المدارس وتحديث بياناتها",'<button class="primary" id="add">＋ إضافة مدرسة</button>');
 c.innerHTML=`<section class="panel"><div class="toolbar"><input class="search" id="search" placeholder="ابحث عن مدرسة"></div><div id="tbl">${table(["اسم المدرسة","المرحلة","المنطقة","المدير"],cache.schools.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.stage)}</td><td>${esc(s.area)}</td><td>${esc(s.manager_name)}${rowActions("schools",s.id)}</tr>`))}</div></section>`;
 }else if(currentPage==="classes"){
 header("الصفوف والشعب","أعداد الطلاب الذكور والإناث حسب المدرسة والصف",'<button class="primary" id="add">＋ إضافة صف / شعبة</button>');
 c.innerHTML=`<section class="panel"><div class="toolbar"><input class="search" id="search" placeholder="ابحث في السجلات"></div><div id="tbl">${table(["المدرسة","الصف","الشعبة","ذكور","إناث","المجموع"],cache.school_classes.map(x=>`<tr><td>${esc(schoolName(x.school_id))}</td><td>${esc(x.grade)}</td><td>${esc(x.section)}</td><td>${x.boys}</td><td>${x.girls}</td><td>${Number(x.boys)+Number(x.girls)}${rowActions("school_classes",x.id)}</tr>`))}</div></section>`;
 }else if(currentPage==="staff"){
 header("الكادر المدرسي","الكادر الإداري والتدريسي والخدمي",'<button class="primary" id="add">＋ إضافة موظف</button>');
 c.innerHTML=`<section class="panel"><div class="toolbar"><input class="search" id="search" placeholder="ابحث بالاسم أو الاختصاص"></div><div id="tbl">${table(["الاسم","المدرسة","الفئة","الصفة","الاختصاص","الساعات"],cache.staff.map(x=>`<tr><td>${esc(x.full_name)}</td><td>${esc(schoolName(x.school_id))}</td><td><span class="badge">${esc(x.category)}</span></td><td>${esc(x.job_title)}</td><td>${esc(x.specialty)}</td><td>${x.hours??""}${rowActions("staff",x.id)}</tr>`))}</div></section>`;
 }else if(currentPage==="notes"){
 header("الملاحظات","تسجيل ومتابعة الملاحظات حسب المدرسة",'<button class="primary" id="add">＋ إضافة ملاحظة</button>');
 c.innerHTML=`<section class="panel">${cache.school_notes.map(n=>`<div class="note"><b>${esc(n.title||"ملاحظة")} · ${esc(schoolName(n.school_id))}</b><small> ${esc(n.note_date||"")}</small><p>${esc(n.body)}</p><button class="edit" data-edit="school_notes:${n.id}">تعديل</button><button class="delete" data-delete="school_notes:${n.id}">حذف</button></div>`).join("")||'<div class="empty">لا توجد ملاحظات.</div>'}</section>`;
 }else if(currentPage==="reports"){
 header("التقارير والإحصائيات","إحصائيات المنطقة التعليمية",' <button class="secondary" id="print">طباعة / PDF</button> <button class="primary" id="csv">تصدير CSV</button>');
 c.innerHTML=`<div class="cards">${metric("المدارس",cache.schools.length)}${metric("الطلاب",totalB+totalG)}${metric("الذكور",totalB)}${metric("الإناث",totalG)}</div><section class="panel"><h3>إحصائيات الطلاب حسب المدرسة</h3>${table(["المدرسة","ذكور","إناث","المجموع"],cache.schools.map(s=>{let a=cache.school_classes.filter(x=>x.school_id===s.id),b=a.reduce((n,x)=>n+Number(x.boys||0),0),g=a.reduce((n,x)=>n+Number(x.girls||0),0);return `<tr><td>${esc(s.name)}</td><td>${b}</td><td>${g}</td><td>${b+g}</td></tr>`}))}</section>`;
 }
 $("#add")?.addEventListener("click",()=>openForm(currentPage==="schools"?"school":currentPage==="classes"?"class":currentPage==="staff"?"staff":"note"));
 $("#print")?.addEventListener("click",()=>window.print());$("#csv")?.addEventListener("click",exportCSV);
 $("#search")?.addEventListener("input",e=>{let q=e.target.value.toLowerCase();$("#tbl").querySelectorAll("tbody tr").forEach(r=>r.hidden=!r.innerText.toLowerCase().includes(q))});
 bindRows();
}
async function openForm(type,id=null){
 if(!cache.schools.length&&type!=="school"){toast("أضف مدرسة أولاً.");return}
 editing={type,id};let tableName=tables[type],old=id?cache[tableName].find(x=>x.id===id)||{}:{};
 const fields=defs[type];$("#modalTitle").textContent=(id?"تعديل ":"إضافة ")+({school:"مدرسة",class:"صف / شعبة",staff:"موظف",note:"ملاحظة"}[type]);
 $("#dataForm").innerHTML=`<div class="form-grid">${fields.map(([key,label,kind,extra])=>{let val=old[key]??"";let required=extra===1?"required":"";let control=kind==="select"?`<select name="${key}">${extra.map(v=>`<option ${val===v?"selected":""}>${v}</option>`).join("")}</select>`:kind==="school"?`<select name="${key}" ${required}><option value="">اختر المدرسة</option>${cache.schools.map(s=>`<option value="${s.id}" ${val===s.id?"selected":""}>${esc(s.name)}</option>`).join("")}</select>`:kind==="textarea"?`<textarea name="${key}" ${required}>${esc(val)}</textarea>`:`<input name="${key}" type="${kind}" value="${esc(val)}" ${required} ${kind==="number"?'min="0"':''}>`;return `<div class="field ${kind==="textarea"?"full":""}"><label>${label}</label>${control}</div>`}).join("")}</div><div class="form-actions"><button class="primary" type="submit">حفظ</button><button class="secondary" type="button" id="cancel">إلغاء</button></div>`;
 $("#modal").hidden=false;$("#modalClose").onclick=closeModal;$("#cancel").onclick=closeModal;
 $("#dataForm").onsubmit=async e=>{e.preventDefault();let data=Object.fromEntries(new FormData(e.currentTarget).entries());["boys","girls","hours"].forEach(k=>{if(k in data)data[k]=Number(data[k]||0)});let query=id?sb.from(tableName).update(data).eq("id",id):sb.from(tableName).insert(data);let {error}=await query;if(error){toast("لم يتم الحفظ: "+error.message);return}closeModal();toast("تم حفظ البيانات");loadPage(currentPage)};
}
function closeModal(){$("#modal").hidden=true;editing=null}
async function removeRecord(tableName,id){if(!confirm("هل تريد حذف هذا السجل؟"))return;let {error}=await sb.from(tableName).delete().eq("id",id);if(error){toast("تعذر الحذف: "+error.message);return}toast("تم الحذف");loadPage(currentPage)}
function exportCSV(){let rows=[["المدرسة","الصف","الشعبة","ذكور","إناث","المجموع"],...cache.school_classes.map(x=>[schoolName(x.school_id),x.grade,x.section,x.boys,x.girls,Number(x.boys)+Number(x.girls)])];let csv="\ufeff"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");let a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="school-student-report.csv";a.click();URL.revokeObjectURL(a.href)}
init();