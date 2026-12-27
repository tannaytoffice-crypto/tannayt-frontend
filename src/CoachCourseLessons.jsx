import React,{useEffect,useState} from "react";

export default function CoachCourseLessons({supabase,workspace,courses}) {
  const [courseId,setCourseId]=useState(courses?.[0]?.id||"");
  const [lessons,setLessons]=useState([]),[form,setForm]=useState({title:"",content:"",resource_url:""});
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  useEffect(()=>{if(!courses.some(c=>c.id===courseId))setCourseId(courses[0]?.id||"");},[courses]);
  useEffect(()=>{load();},[courseId,workspace?.id]);
  async function load(){
    if(!workspace?.id||!courseId){setLessons([]);return;}
    const {data,error}=await supabase.from("trainer_course_lessons").select("*")
      .eq("workspace_id",workspace.id).eq("course_id",courseId).order("sort_order").order("created_at");
    if(error)setError(error.message);else{setError("");setLessons(data||[]);}
  }
  async function add(e){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("trainer_course_lessons").insert({
      workspace_id:workspace.id,course_id:courseId,title:form.title.trim(),
      content:form.content.trim()||null,resource_url:form.resource_url.trim()||null,
      sort_order:lessons.length,is_published:true
    });
    setBusy(false);
    if(error){setError(error.message);return;}
    setForm({title:"",content:"",resource_url:""});setNotice("Leçon publiée pour les élèves inscrits.");await load();
  }
  async function toggle(lesson){
    const {error}=await supabase.from("trainer_course_lessons").update({is_published:!lesson.is_published,updated_at:new Date().toISOString()}).eq("id",lesson.id).eq("workspace_id",workspace.id);
    if(error)setError(error.message);else await load();
  }
  async function remove(lesson){
    if(!window.confirm("Supprimer cette leçon ?"))return;
    const {error}=await supabase.from("trainer_course_lessons").delete().eq("id",lesson.id).eq("workspace_id",workspace.id);
    if(error)setError(error.message);else{setNotice("Leçon supprimée.");await load();}
  }
  return <div style={{background:"#fff",border:"1px solid #e8e1d4",borderRadius:14,padding:16}}>
    <h3>Leçons et ressources des formations</h3>
    <p style={{color:"#68746d",fontSize:13}}>Les élèves ne voient que les leçons publiées des formations pour lesquelles leur inscription a été acceptée.</p>
    <label style={{display:"block",fontSize:12,fontWeight:700,marginBottom:14}}>Formation
      <select value={courseId} onChange={e=>setCourseId(e.target.value)} style={{display:"block",width:"100%",maxWidth:520,padding:10,marginTop:6}}>
        {courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
    </label>
    {!courses.length?<p>Aucune formation n'a encore été créée.</p>:<>
      <form onSubmit={add} style={{display:"grid",gap:10,marginBottom:20}}>
        <input required maxLength={180} placeholder="Titre de la leçon" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} style={input}/>
        <textarea rows={4} placeholder="Contenu, consignes ou explications de la leçon" value={form.content} onChange={e=>setForm({...form,content:e.target.value})} style={input}/>
        <input type="url" placeholder="Lien HTTPS vers un document ou une vidéo (facultatif)" value={form.resource_url} onChange={e=>setForm({...form,resource_url:e.target.value})} style={input}/>
        <button disabled={busy} style={button}>{busy?"Publication…":"Ajouter et publier la leçon"}</button>
      </form>
      {lessons.map((l,i)=><article key={l.id} style={{padding:"13px 0",borderTop:"1px solid #eee8dc"}}>
        <b>{i+1}. {l.title}</b><p style={{whiteSpace:"pre-wrap",fontSize:13,color:"#68746d"}}>{l.content||"Aucun texte ajouté."}</p>
        {l.resource_url&&<p><a href={l.resource_url} target="_blank" rel="noreferrer">Ouvrir la ressource</a></p>}
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" onClick={()=>toggle(l)} style={light}>{l.is_published?"Dépublier":"Publier"}</button><button type="button" onClick={()=>remove(l)} style={light}>Supprimer</button><small style={{alignSelf:"center",color:"#68746d"}}>{l.is_published?"Visible aux élèves inscrits":"Masquée aux élèves"}</small></div>
      </article>)}
      {!lessons.length&&<p>Aucune leçon pour cette formation.</p>}
    </>}
    {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}{notice&&<p role="status" style={{color:"#28613f"}}>{notice}</p>}
  </div>;
}
const input={width:"100%",padding:11,border:"1px solid #d8d1c4",borderRadius:8,boxSizing:"border-box"};
const button={border:0,borderRadius:9,padding:"11px 14px",background:"#10243f",color:"#fff",fontWeight:700};
const light={border:"1px solid #d8d1c4",borderRadius:8,padding:"7px 10px",background:"#fff",color:"#10243f"};
