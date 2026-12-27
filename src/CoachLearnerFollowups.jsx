import React, { useEffect, useMemo, useState } from "react";

export default function CoachLearnerFollowups({ supabase, workspace, user }) {
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [courseId, setCourseId] = useState("all");
  const [channel, setChannel] = useState("email");
  const [scheduledAt, setScheduledAt] = useState(new Date(Date.now() + 3600000).toISOString().slice(0,16));
  const [subject, setSubject] = useState("Rappel concernant votre formation");
  const [message, setMessage] = useState("Bonjour {{prenom}},\n\nNous vous rappelons votre formation {{formation}}.\n\nÀ bientôt !");
  const [campaignName, setCampaignName] = useState("Rappel aux apprenants");

  async function load() {
    if (!workspace?.id) return;
    setLoading(true); setError("");
    const [c,e,q] = await Promise.all([
      supabase.from("trainer_courses").select("id,title").eq("workspace_id",workspace.id).order("created_at",{ascending:false}),
      supabase.from("trainer_enrollments").select("id,status,course_id,student_contact_id,trainer_courses(title),crm_contacts:crm_contacts!trainer_enrollments_student_contact_id_workspace_id_fkey(id,full_name,email,phone,marketing_consent,preferred_channel,marketing_opt_out_at)").eq("workspace_id",workspace.id).order("enrolled_at",{ascending:false}),
      supabase.from("message_queue").select("id,recipient,channel,subject,message,status,scheduled_at,created_at").eq("workspace_id",workspace.id).order("scheduled_at",{ascending:false}).limit(60)
    ]);
    const failed=[c,e,q].find(x=>x.error);
    if(failed) setError("Chargement : "+failed.error.message);
    setCourses(c.data||[]); setEnrollments(e.data||[]); setQueue(q.data||[]);
    setLoading(false);
  }
  useEffect(()=>{load();},[workspace?.id]);

  const eligible = useMemo(()=>enrollments.filter(x=>{
    const contact=x.crm_contacts;
    const rightCourse=courseId==="all" || x.course_id===courseId;
    const active=["enrolled","lead"].includes(x.status);
    const hasDestination=channel==="email"?Boolean(contact?.email):Boolean(contact?.phone);
    return rightCourse && active && hasDestination && contact?.marketing_consent===true && !contact?.marketing_opt_out_at;
  }),[enrollments,courseId,channel]);

  function personalize(text, enrollment) {
    const c=enrollment.crm_contacts||{};
    const course=enrollment.trainer_courses?.title || courses.find(x=>x.id===enrollment.course_id)?.title || "votre formation";
    return String(text||"").replaceAll("{{prenom}}",(c.full_name||"").trim().split(/\s+/)[0]||"bonjour").replaceAll("{{nom}}",c.full_name||"").replaceAll("{{formation}}",course);
  }

  async function schedule(ev) {
    ev.preventDefault();
    if(!eligible.length){setError("Aucun apprenant éligible : vérifiez les inscriptions, les coordonnées et le consentement de communication.");return;}
    if(new Date(scheduledAt)<=new Date()){setError("Choisissez une date future.");return;}
    setBusy(true);setError("");setNotice("");
    const at=new Date(scheduledAt).toISOString();
    const {data:campaign,error:campaignError}=await supabase.from("crm_campaigns").insert({
      workspace_id:workspace.id,name:campaignName.trim()||"Relance apprenants",
      message,channel,scheduled_at:at,status:"scheduled"
    }).select("id").single();
    if(campaignError){setBusy(false);setError(campaignError.message);return;}
    const rows=eligible.map(enrollment=>{
      const contact=enrollment.crm_contacts;
      return {
        workspace_id:workspace.id,contact_id:contact.id,
        channel,recipient:channel==="email"?contact.email:contact.phone,
        subject:channel==="email"?(subject||null):null,
        message:personalize(message,enrollment),
        message_type:"training_reminder",status:"pending",scheduled_at:at,
        automation_key:"coach_training_followup_"+campaign.id,
        idempotency_key:"coach-training-"+campaign.id+"-"+contact.id
      };
    });
    const {error:queueError}=await supabase.from("message_queue").insert(rows);
    setBusy(false);
    if(queueError){
      await supabase.from("crm_campaigns").update({status:"cancelled"}).eq("id",campaign.id).eq("workspace_id",workspace.id);
      setError("La campagne n'a pas été mise en file : "+queueError.message);return;
    }
    setNotice(rows.length+" message(s) préparé(s) dans la file d'attente. Aucun message n'a été envoyé.");
    await load();
  }

  async function cancel(item) {
    const {error:err}=await supabase.from("message_queue").update({status:"cancelled"}).eq("id",item.id).eq("workspace_id",workspace.id).eq("status","pending");
    if(err)setError(err.message);else{setNotice("Message en attente annulé.");await load();}
  }

  const panel={background:"#fff",border:"1px solid #e8e1d4",borderRadius:14,padding:16,marginBottom:14};
  const input={width:"100%",padding:10,border:"1px solid #d8d1c4",borderRadius:8,boxSizing:"border-box"};
  const button={border:0,borderRadius:9,padding:"10px 14px",background:"#10243f",color:"#fff",fontWeight:700};
  return <section style={{color:"#14243a"}}>
    <div style={panel}>
      <h2>Relances et accompagnement des apprenants</h2>
      <p>Préparez des messages personnalisés et programmez leur mise en file pour les apprenants qui ont accepté les communications.</p>
      <form onSubmit={schedule}>
        <label style={{display:"block",margin:"12px 0"}}>Nom de la campagne<input style={input} value={campaignName} onChange={e=>setCampaignName(e.target.value)}/></label>
        <label style={{display:"block",margin:"12px 0"}}>Formation concernée<select style={input} value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="all">Toutes les formations</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
        <label style={{display:"block",margin:"12px 0"}}>Canal<select style={input} value={channel} onChange={e=>setChannel(e.target.value)}><option value="email">E-mail</option><option value="whatsapp">WhatsApp (file d'attente uniquement)</option></select></label>
        <p><b>{eligible.length}</b> apprenant(s) éligible(s) avec consentement et coordonnées valides.</p>
        {channel==="email"&&<label style={{display:"block",margin:"12px 0"}}>Objet<input style={input} value={subject} onChange={e=>setSubject(e.target.value)}/></label>}
        <label style={{display:"block",margin:"12px 0"}}>Message personnalisé<textarea required rows={7} style={input} value={message} onChange={e=>setMessage(e.target.value)}/></label>
        <small>Variables : {"{{prenom}}"}, {"{{nom}}"}, {"{{formation}}"}. Elles seront remplacées pour chaque apprenant.</small>
        <label style={{display:"block",margin:"12px 0"}}>Date et heure de programmation<input required type="datetime-local" min={new Date().toISOString().slice(0,16)} style={input} value={scheduledAt} onChange={e=>setScheduledAt(e.target.value)}/></label>
        <button disabled={busy||loading} style={button}>{busy?"Préparation…":"Programmer la relance"}</button>
      </form>
      {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}
      {notice&&<p role="status">{notice}</p>}
    </div>
    <div style={panel}>
      <h3>Messages programmés et historique</h3>
      {loading?<p>Chargement…</p>:queue.length?queue.map(item=><div key={item.id} style={{padding:"12px 0",borderBottom:"1px solid #eee",display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
        <div><b>{item.recipient}</b><div>{item.channel} · {new Date(item.scheduled_at).toLocaleString("fr-FR")} · {item.status}</div><small>{item.subject||item.message?.slice(0,110)}</small></div>
        {item.status==="pending"&&<button type="button" style={{...button,background:"#fff",color:"#10243f",border:"1px solid #d8d1c4"}} onClick={()=>cancel(item)}>Annuler</button>}
      </div>):<p>Aucun message programmé.</p>}
    </div>
    <div style={{...panel,background:"#fff9e9"}}><b>Transparence sur l'envoi :</b> le moteur CRM TANNAYT est actuellement désactivé. Les messages sont enregistrés et programmés dans la file, mais ils ne partiront pas tant que le moteur d'envoi et un fournisseur e-mail/WhatsApp ne seront pas configurés et testés. Aucun message n'est envoyé par ce module aujourd'hui.</div>
  </section>;
}
