import React, { useEffect, useMemo, useState } from "react";
import CoachStoreManager from "./CoachStoreManager.jsx";
import CoachLearnerFollowups from "./CoachLearnerFollowups.jsx";
import CoachMeetings from "./CoachMeetings.jsx";
import ProspectionIA from "./ProspectionIA.jsx";
import CoachPublicProfileManager from "./CoachPublicProfileManager.jsx";
import CoachCourseLessons from "./CoachCourseLessons.jsx";

/** Espace COACH TANNAYT — aligné sur le schéma Supabase réellement installé. */
export default function TrainerWorkspace({ supabase, user, onBack }) {
  const [workspace, setWorkspace] = useState(null);
  const [tab, setTab] = useState("dashboard");
  const [data, setData] = useState({ students: [], courses: [], enrollments: [], enrollmentRequests: [], payments: [], sessions: [], attendance: [], reminders: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ payment_methods: [] });
  const [showForm, setShowForm] = useState(false);
  const [selectedSession, setSelectedSession] = useState("");

  const money = n => new Intl.NumberFormat("fr-FR").format(Number(n || 0)) + " GNF";
  const date = v => v ? new Date(v).toLocaleString("fr-FR") : "—";
  const panel = { background: "#fff", border: "1px solid #e8e1d4", borderRadius: 14, padding: 16, marginBottom: 14 };
  const btn = { border: 0, borderRadius: 9, padding: "9px 12px", background: "#10243f", color: "#fff", fontWeight: 700 };
  const lightBtn = { border: "1px solid #d8d1c4", borderRadius: 8, padding: "7px 9px", background: "#fff", color: "#10243f", fontWeight: 600 };
  const row = { padding: "12px 0", borderBottom: "1px solid #eee8dc", display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" };

  async function load() {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true); setError("");
    const { data: membership, error: mErr } = await supabase.from("trainer_workspace_members")
      .select("workspace_id,member_role,status,trainer_workspaces(id,name,status)")
      .eq("user_id", user.id).eq("status", "active").maybeSingle();
    const ws = Array.isArray(membership?.trainer_workspaces) ? membership.trainer_workspaces[0] : membership?.trainer_workspaces;
    if (mErr || !membership?.workspace_id || ws?.status !== "active") {
      setWorkspace(null); setError(mErr?.message || "Votre espace COACH n'est pas encore activé par la direction TANNAYT."); setLoading(false); return;
    }
    const wid = membership.workspace_id;
    setWorkspace(ws);
    const [s,c,e,er,p,se,a,r] = await Promise.all([
      supabase.from("crm_contacts").select("id,full_name,phone,email,notes,status,marketing_consent,created_at").eq("workspace_id",wid).order("created_at",{ascending:false}),
      supabase.from("trainer_courses").select("id,workspace_id,title,description,price,currency,status,created_at,updated_at,payment_methods").eq("workspace_id",wid).order("created_at",{ascending:false}),
      supabase.from("trainer_enrollments").select("*,crm_contacts:crm_contacts!trainer_enrollments_student_contact_id_workspace_id_fkey(id,full_name,phone),trainer_courses:trainer_courses!trainer_enrollments_course_id_workspace_id_fkey(title,price)").eq("workspace_id",wid).order("enrolled_at",{ascending:false}),
      supabase.from("trainer_enrollment_requests").select("*,trainer_courses(title,price,currency,payment_methods)").eq("workspace_id",wid).order("created_at",{ascending:false}),
      supabase.from("trainer_payments").select("*,trainer_enrollments!trainer_payments_enrollment_id_workspace_id_fkey(id,student_contact_id,crm_contacts:crm_contacts!trainer_enrollments_student_contact_id_workspace_id_fkey(full_name),trainer_courses:trainer_courses!trainer_enrollments_course_id_workspace_id_fkey(title))").eq("workspace_id",wid).order("created_at",{ascending:false}),
      supabase.from("trainer_sessions").select("*").eq("workspace_id",wid).order("starts_at",{ascending:true}),
      supabase.from("trainer_attendance").select("*,trainer_enrollments!trainer_attendance_enrollment_id_workspace_id_fkey(student_contact_id,crm_contacts:crm_contacts!trainer_enrollments_student_contact_id_workspace_id_fkey(full_name),trainer_courses:trainer_courses!trainer_enrollments_course_id_workspace_id_fkey(title))").eq("workspace_id",wid).order("marked_at",{ascending:false}).limit(100),
      supabase.from("trainer_reminders").select("*").eq("workspace_id",wid).order("due_at",{ascending:true})
    ]);
    const failed = [s,c,e,er,p,se,a,r].find(x => x.error);
    if (failed) setError("Erreur de chargement : " + failed.error.message);
    setData({ students:s.data||[], courses:c.data||[], enrollments:e.data||[], enrollmentRequests:er.data||[], payments:p.data||[], sessions:se.data||[], attendance:a.data||[], reminders:r.data||[] });
    setLoading(false);
  }
  useEffect(() => { load(); }, [user?.id]);

  const stats = useMemo(() => ({
    students:data.students.length, courses:data.courses.filter(x=>x.status==="active").length,
    enrollments:data.enrollments.filter(x=>x.status!=="cancelled").length,
    paid:data.payments.filter(x=>x.status==="paid").reduce((n,x)=>n+Number(x.amount||0),0),
    reminders:data.reminders.filter(x=>x.status==="open").length,
    absences:data.attendance.filter(x=>x.attendance_status==="absent").length
  }),[data]);

  const fields = {
    student:[["full_name","Nom complet","text",true],["phone","Téléphone","tel"],["email","E-mail","email"],["notes","Notes","textarea"]],
    course:[["title","Nom de la formation","text",true],["description","Description","textarea"],["price","Prix (GNF)","number"]],
    session:[["title","Titre de la séance","text",true],["starts_at","Date et heure","datetime-local",true],["location","Lieu ou lien de réunion en ligne (Meet, etc.)","text"],["notes","Notes","textarea"]],
    reminder:[["title","Titre du rappel","text",true],["message","Détail","textarea"],["due_at","Date et heure","datetime-local",true]]
  };
  function openForm(kind, extra={}) { setForm({kind,payment_methods:[],...extra,due_at:new Date(Date.now()+3600000).toISOString().slice(0,16),starts_at:new Date(Date.now()+3600000).toISOString().slice(0,16)}); setShowForm(true); }
  async function save(ev) {
    ev.preventDefault(); if(!workspace) return; setBusy(true); setError(""); setNotice("");
    let table="", payload={workspace_id:workspace.id};
    if(form.kind==="student") { table="crm_contacts"; payload={...payload,user_id:user.id,full_name:form.full_name,phone:form.phone||null,email:form.email||null,notes:form.notes||null,status:"new",marketing_consent:false,followup_enabled:false}; }
    if(form.kind==="course") {
      const price=Number(form.price||0), methods=form.payment_methods||[];
      if(price>0&&(!methods.length||!String(form.payment_instructions||"").trim())){setBusy(false);setError("Pour une formation payante, choisissez au moins un moyen de paiement et indiquez les instructions (numéro, nom du bénéficiaire, etc.).");return;}
      table="trainer_courses"; payload={...payload,title:form.title,description:form.description||null,price,currency:"GNF",status:form.status||"active",payment_methods:price>0?methods:[]};
    }
    if(form.kind==="session") { table="trainer_sessions"; payload={...payload,course_id:form.course_id,title:form.title,starts_at:new Date(form.starts_at).toISOString(),location:form.location||null,notes:form.notes||null}; }
    if(form.kind==="reminder") { table="trainer_reminders"; payload={...payload,title:form.title,message:form.message||null,due_at:new Date(form.due_at).toISOString(),created_by:user.id}; }
    let savedCourse=null;
    if(form.kind==="course"&&form.id){
      const {data:updated,error:err}=await supabase.from("trainer_courses").update(payload).eq("id",form.id).eq("workspace_id",workspace.id).select("id").single();
      if(err){setBusy(false);setError(err.message);return;} savedCourse=updated;
    } else {
      const {data:created,error:err}=await supabase.from(table).insert(payload).select("id").maybeSingle();
      if(err){setBusy(false);setError(err.message);return;} savedCourse=created;
    }
    if(form.kind==="course"&&savedCourse?.id){
      const instructions=String(form.payment_instructions||"").trim();
      if(Number(form.price||0)>0){
        const {error:settingsError}=await supabase.from("trainer_course_payment_settings").upsert({workspace_id:workspace.id,course_id:savedCourse.id,instructions,updated_at:new Date().toISOString()},{onConflict:"course_id,workspace_id"});
        if(settingsError){setBusy(false);setError("Formation enregistrée, mais les instructions de paiement n'ont pas été sauvegardées : "+settingsError.message);return;}
      } else await supabase.from("trainer_course_payment_settings").delete().eq("workspace_id",workspace.id).eq("course_id",savedCourse.id);
    }
    setBusy(false);setShowForm(false);setNotice("Enregistrement effectué.");await load();
  }
  async function update(table,id,values){const {error:err}=await supabase.from(table).update(values).eq("id",id).eq("workspace_id",workspace.id);if(err)setError(err.message);else await load();}
  async function createEnrollmentFromRequest(request, paid=false){
    const course=data.courses.find(c=>c.id===request.course_id);
    const {data:contact,error:contactError}=await supabase.from("crm_contacts").insert({
      workspace_id:workspace.id,user_id:request.student_user_id,full_name:request.student_name,
      email:request.student_email,phone:request.student_phone||null,status:"new",
      notes:request.message||null,marketing_consent:false,followup_enabled:false
    }).select("id").single();
    if(contactError)throw new Error("Impossible d'enregistrer l'élève : "+contactError.message);
    const {data:enrollment,error:enrollError}=await supabase.from("trainer_enrollments").insert({
      workspace_id:workspace.id,student_contact_id:contact.id,course_id:request.course_id,
      agreed_amount:Number(course?.price||0),currency:course?.currency||"GNF",status:"enrolled",
      notes:paid?"Inscription en ligne — paiement confirmé par le Coach.":"Inscription gratuite acceptée par le Coach."
    }).select("id").single();
    if(enrollError){await supabase.from("crm_contacts").delete().eq("id",contact.id).eq("workspace_id",workspace.id);throw new Error("L'élève n'a pas pu être inscrit : "+enrollError.message);}
    if(paid){
      const {error:payError}=await supabase.from("trainer_payments").insert({
        workspace_id:workspace.id,enrollment_id:enrollment.id,amount:Number(course?.price||0),
        currency:course?.currency||"GNF",payment_method:request.payment_method||null,
        reference:request.payment_reference||null,status:"paid",paid_at:new Date().toISOString(),
        notes:request.payment_note||"Paiement vérifié manuellement par le Coach."
      });
      if(payError)throw new Error("Inscription créée, mais l'historique du paiement n'a pas été enregistré : "+payError.message);
    }
  }
  async function reviewEnrollmentRequest(request, decision){
    if(!workspace?.id||!user?.id)return;
    setBusy(true);setError("");setNotice("");
    try{
      if(decision==="accepted"){
        const course=data.courses.find(c=>c.id===request.course_id);
        if(Number(course?.price||0)>0){
          const {data:settings,error:settingsError}=await supabase.from("trainer_course_payment_settings").select("instructions").eq("workspace_id",workspace.id).eq("course_id",request.course_id).maybeSingle();
          if(settingsError)throw new Error(settingsError.message);
          if(!settings?.instructions?.trim())throw new Error("Ajoutez les instructions de paiement dans les paramètres de cette formation avant d'accepter la demande.");
          const {error:updateError}=await supabase.from("trainer_enrollment_requests").update({status:"awaiting_payment",payment_instructions:settings.instructions,responded_at:new Date().toISOString()}).eq("id",request.id).eq("workspace_id",workspace.id).eq("status","pending");
          if(updateError)throw new Error(updateError.message);
          setNotice("Demande acceptée sous réserve du paiement. Le Client voit maintenant vos instructions.");
        }else{
          await createEnrollmentFromRequest(request,false);
          const {error:updateError}=await supabase.from("trainer_enrollment_requests").update({status:"accepted",responded_at:new Date().toISOString()}).eq("id",request.id).eq("workspace_id",workspace.id).eq("status","pending");
          if(updateError)throw new Error(updateError.message);
          setNotice("Inscription gratuite acceptée. L'élève a accès aux leçons publiées.");
        }
      }else{
        const {error:updateError}=await supabase.from("trainer_enrollment_requests").update({status:"rejected",responded_at:new Date().toISOString()}).eq("id",request.id).eq("workspace_id",workspace.id).eq("status","pending");
        if(updateError)throw new Error(updateError.message);
        setNotice("Demande refusée.");
      }
    }catch(e){setError(e.message||"Une erreur est survenue.");}
    setBusy(false);await load();
  }
  async function confirmEnrollmentPayment(request){
    if(!window.confirm("Confirmez-vous avoir réellement reçu le paiement intégral de cette formation ?"))return;
    setBusy(true);setError("");setNotice("");
    try{
      await createEnrollmentFromRequest(request,true);
      const {error:updateError}=await supabase.from("trainer_enrollment_requests").update({status:"accepted",payment_confirmed_at:new Date().toISOString(),payment_confirmed_by:user.id,responded_at:new Date().toISOString()}).eq("id",request.id).eq("workspace_id",workspace.id).eq("status","payment_submitted");
      if(updateError)throw new Error(updateError.message);
      setNotice("Paiement confirmé. L'élève est inscrit et ses leçons sont maintenant accessibles.");
    }catch(e){setError(e.message||"Impossible de confirmer ce paiement.");}
    setBusy(false);await load();
  }
  async function enroll(studentId,courseId){const course=data.courses.find(x=>x.id===courseId);const {error:err}=await supabase.from("trainer_enrollments").insert({workspace_id:workspace.id,student_contact_id:studentId,course_id:courseId,agreed_amount:Number(course?.price||0),currency:"GNF",status:"enrolled"});if(err)setError(err.message);else{setNotice("Inscription enregistrée.");await load();}}
  async function addPayment(enrollmentId,amount){const {error:err}=await supabase.from("trainer_payments").insert({workspace_id:workspace.id,enrollment_id:enrollmentId,amount:Number(amount),currency:"GNF",payment_method:"cash",status:"paid",paid_at:new Date().toISOString()});if(err)setError(err.message);else{setNotice("Paiement enregistré.");await load();}}
  async function createSessionAttendance(enrollmentId,status){if(!selectedSession){setError("Choisissez d'abord une séance.");return;}const {error:err}=await supabase.from("trainer_attendance").upsert({workspace_id:workspace.id,session_id:selectedSession,enrollment_id:enrollmentId,attendance_status:status,marked_at:new Date().toISOString()},{onConflict:"session_id,enrollment_id"});if(err)setError(err.message);else{setNotice("Présence enregistrée.");await load();}}

  const tabs=[["dashboard","Vue générale"],["students","Élèves"],["courses","Formations"],["lessons","Leçons & ressources"],["requests","Demandes élèves"],["enrollments","Inscriptions"],["payments","Paiements"],["attendance","Présences"],["followups","Apprenants & relances"],["meetings","Réunions & PV"],["prospecting","Prospection IA"],["profile","Profil public"],["reminders","Rappels"],["store","Ma boutique (facultatif)"]];
  return <section className="section dashboard" style={{maxWidth:1180,margin:"0 auto",color:"#14243a"}}>
    <header style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}><div><div className="eyebrow">TANNAYT · ESPACE COACH</div><h1 className="page-title">{workspace?.name||"Mon espace de travail"}</h1><p className="page-subtitle">Élèves, formations, inscriptions, paiements et suivi.</p></div>{onBack&&<button style={lightBtn} onClick={onBack}>Retour</button>}</header>
    {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}{notice&&<p role="status">{notice}</p>}
    {loading?<p>Chargement de votre espace…</p>:!workspace?<div style={panel}><b>Accès en attente</b><p>La direction TANNAYT doit créer votre espace et activer votre compte.</p></div>:<>
      <nav style={{display:"flex",gap:8,overflowX:"auto",padding:"12px 0 18px"}}>{tabs.map(([id,label])=><button key={id} onClick={()=>setTab(id)} style={{...lightBtn,background:tab===id?"#10243f":"#fff",color:tab===id?"#fff":"#10243f",whiteSpace:"nowrap"}}>{label}</button>)}</nav>
      {tab==="dashboard"&&<><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:12}}>{[["Élèves",stats.students],["Formations actives",stats.courses],["Inscriptions",stats.enrollments],["Paiements reçus",money(stats.paid)],["Rappels ouverts",stats.reminders],["Absences",stats.absences]].map(([k,v])=><div key={k} style={panel}><small>{k}</small><h2>{v}</h2></div>)}</div><div style={panel}><h3>Rappels à traiter</h3>{data.reminders.filter(x=>x.status==="open").slice(0,8).map(x=><div key={x.id} style={row}><div><b>{x.title}</b><small style={{display:"block"}}>{date(x.due_at)} · {x.message||"Rappel"}</small></div><button style={lightBtn} onClick={()=>update("trainer_reminders",x.id,{status:"done"})}>Terminé</button></div>)}{!stats.reminders&&<p>Aucun rappel en attente.</p>}</div></>}
      {tab==="students"&&<div style={panel}><div style={row}><h3>Élèves / contacts</h3><button style={btn} onClick={()=>openForm("student")}>+ Ajouter un élève</button></div>{data.students.map(x=><div key={x.id} style={row}><div><b>{x.full_name}</b><small style={{display:"block"}}>{x.phone||x.email||"Coordonnées non renseignées"}</small></div><span>{x.status}</span></div>)}{!data.students.length&&<p>Aucun élève enregistré.</p>}</div>}
      {tab==="courses"&&<div style={panel}><div style={row}><h3>Formations</h3><button style={btn} onClick={()=>openForm("course")}>+ Créer une formation</button></div>{data.courses.map(x=><div key={x.id} style={row}><div><b>{x.title}</b><small style={{display:"block"}}>{money(x.price)} · {Number(x.price)>0?(x.payment_methods||[]).join(", "):"Gratuite"}</small></div><div style={{display:"flex",gap:6}}><button style={lightBtn} onClick={async()=>{const {data:settings}=await supabase.from("trainer_course_payment_settings").select("instructions").eq("workspace_id",workspace.id).eq("course_id",x.id).maybeSingle();openForm("course",{...x,payment_instructions:settings?.instructions||""});}}>Modifier</button><button style={lightBtn} onClick={()=>update("trainer_courses",x.id,{status:x.status==="active"?"archived":"active"})}>{x.status==="active"?"Archiver":"Réactiver"}</button></div></div>)}{!data.courses.length&&<p>Aucune formation créée.</p>}</div>}
      {tab==="lessons"&&<CoachCourseLessons supabase={supabase} workspace={workspace} courses={data.courses}/>}
      {tab==="requests"&&<div style={panel}><div style={row}><h3>Demandes d'inscription reçues</h3><button style={lightBtn} onClick={load}>Actualiser</button></div>{data.enrollmentRequests.map(x=><article key={x.id} style={{padding:"14px 0",borderBottom:"1px solid #eee8dc"}}><div style={row}><div><b>{x.student_name}</b><small style={{display:"block"}}>{x.student_email} · {x.student_phone||"Téléphone non renseigné"}</small><small style={{display:"block"}}>{x.trainer_courses?.title||"Formation"} · {money(x.trainer_courses?.price||0)}</small></div><b>{({pending:"En attente",awaiting_payment:"En attente du paiement",payment_submitted:"Paiement à vérifier",accepted:"Inscrit",rejected:"Refusée",cancelled:"Annulée"})[x.status]||x.status}</b></div>{x.message&&<p style={{color:"#68746d"}}>{x.message}</p>}{x.status==="pending"&&<div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button disabled={busy} style={btn} onClick={()=>reviewEnrollmentRequest(x,"accepted")}>Accepter la demande</button><button disabled={busy} style={lightBtn} onClick={()=>reviewEnrollmentRequest(x,"rejected")}>Refuser</button></div>}{x.status==="payment_submitted"&&<div style={{background:"#f7f4ed",padding:12,borderRadius:8}}><p><b>Moyen :</b> {x.payment_method||"Non précisé"}</p><p><b>Référence :</b> {x.payment_reference||"Non fournie"}</p>{x.payment_note&&<p><b>Note :</b> {x.payment_note}</p>}<p>Vérifiez le paiement directement sur votre compte avant de confirmer.</p><button disabled={busy} style={btn} onClick={()=>confirmEnrollmentPayment(x)}>Confirmer le paiement reçu</button></div>}</article>)}{!data.enrollmentRequests.length&&<p>Aucune demande d'inscription reçue pour le moment.</p>}</div>}
      {tab==="enrollments"&&<div style={panel}><h3>Inscriptions</h3>{data.students.length&&data.courses.length?<div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}><select id="tw-student" defaultValue="" style={lightBtn}><option value="">Choisir un élève</option>{data.students.map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select><select id="tw-course" defaultValue="" style={lightBtn}><option value="">Choisir une formation</option>{data.courses.filter(x=>x.status==="active").map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select><button style={btn} onClick={()=>{const s=document.getElementById("tw-student").value,c=document.getElementById("tw-course").value;if(s&&c)enroll(s,c);else setError("Choisissez un élève et une formation.");}}>Inscrire</button></div>:<p>Ajoutez d'abord un élève et une formation.</p>}{data.enrollments.map(x=><div key={x.id} style={row}><div><b>{x.crm_contacts?.full_name||"Élève"}</b><small style={{display:"block"}}>{x.trainer_courses?.title} · {money(x.agreed_amount)}</small></div><select value={x.status} onChange={e=>update("trainer_enrollments",x.id,{status:e.target.value})} style={lightBtn}><option value="lead">Prospect</option><option value="enrolled">Inscrit</option><option value="completed">Terminé</option><option value="cancelled">Annulé</option></select></div>)}</div>}
      {tab==="payments"&&<div style={panel}><h3>Paiements</h3>{data.enrollments.filter(x=>x.status!=="cancelled").map(x=><div key={x.id} style={row}><div><b>{x.crm_contacts?.full_name||"Élève"}</b><small style={{display:"block"}}>{x.trainer_courses?.title} · {money(x.agreed_amount)}</small></div><button style={lightBtn} onClick={()=>{const amount=window.prompt("Montant reçu (GNF)");if(amount&&Number(amount)>0)addPayment(x.id,amount);}}>Ajouter paiement</button></div>)}<h4>Historique</h4>{data.payments.map(x=><p key={x.id}>{money(x.amount)} · {x.status} · {date(x.paid_at)}</p>)}</div>}
      {tab==="attendance"&&<div style={panel}><div style={row}><h3>Présences</h3><button style={btn} onClick={()=>openForm("session",{course_id:data.courses[0]?.id||""})}>+ Créer une séance</button></div><label>Séance : <select value={selectedSession} onChange={e=>setSelectedSession(e.target.value)} style={lightBtn}><option value="">Choisir une séance</option>{data.sessions.map(x=><option key={x.id} value={x.id}>{x.title} — {date(x.starts_at)}</option>)}</select></label>{data.enrollments.filter(x=>x.status==="enrolled").map(x=><div key={x.id} style={row}><b>{x.crm_contacts?.full_name||"Élève"}</b><div style={{display:"flex",gap:5,flexWrap:"wrap"}}>{[["present","Présent"],["absent","Absent"],["late","Retard"],["excused","Excusé"]].map(([v,label])=><button key={v} style={lightBtn} onClick={()=>createSessionAttendance(x.id,v)}>{label}</button>)}</div></div>)}<h4>Historique récent</h4>{data.attendance.map(x=><p key={x.id}>{x.trainer_enrollments?.crm_contacts?.full_name||"Élève"} · {x.attendance_status} · {date(x.marked_at)}</p>)}</div>}
      {tab==="store"&&<CoachStoreManager supabase={supabase} workspace={workspace}/>}
      {tab==="followups"&&<CoachLearnerFollowups supabase={supabase} workspace={workspace} user={user}/>}
      {tab==="meetings"&&<CoachMeetings supabase={supabase} workspace={workspace}/>}
      {tab==="prospecting"&&<ProspectionIA supabase={supabase} workspace={workspace} audience="coach" toast={setNotice}/> }
      {tab==="profile"&&<CoachPublicProfileManager supabase={supabase} workspace={workspace} user={user}/>}
      {tab==="reminders"&&<div style={panel}><div style={row}><h3>Rappels</h3><button style={btn} onClick={()=>openForm("reminder")}>+ Créer un rappel</button></div>{data.reminders.map(x=><div key={x.id} style={row}><div><b>{x.title}</b><small style={{display:"block"}}>{date(x.due_at)} · {x.message||"—"}</small></div><select value={x.status} onChange={e=>update("trainer_reminders",x.id,{status:e.target.value})} style={lightBtn}><option value="open">À faire</option><option value="done">Terminé</option><option value="dismissed">Ignoré</option></select></div>)}</div>}
    </>}
    {showForm&&<div role="dialog" aria-modal="true" style={{position:"fixed",inset:0,zIndex:100,background:"#0008",display:"grid",placeItems:"center",padding:16}}><form onSubmit={save} style={{background:"#fff",color:"#14243a",borderRadius:14,padding:22,width:"min(100%,480px)",maxHeight:"90vh",overflow:"auto"}}><h2>{form.kind==="student"?"Ajouter un élève":form.kind==="course"?"Créer une formation":form.kind==="session"?"Créer une séance":"Créer un rappel"}</h2>{form.kind==="session"&&<label style={{display:"block",margin:"12px 0"}}>Formation<select required value={form.course_id||""} onChange={e=>setForm({...form,course_id:e.target.value})} style={{display:"block",width:"100%",padding:10}}><option value="">Choisir</option>{data.courses.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}{(fields[form.kind]||[]).map(([key,label,type,required])=><label key={key} style={{display:"block",margin:"12px 0"}}><span style={{display:"block",fontSize:13,fontWeight:700,marginBottom:5}}>{label}</span>{type==="textarea"?<textarea required={required} rows={3} value={form[key]||""} onChange={e=>setForm({...form,[key]:e.target.value})} style={{width:"100%",padding:10,border:"1px solid #ddd",borderRadius:8}}/>:<input required={required} type={type} min={type==="number"?0:undefined} value={form[key]||""} onChange={e=>setForm({...form,[key]:e.target.value})} style={{width:"100%",padding:10,border:"1px solid #ddd",borderRadius:8}}/>}</label>)}{form.kind==="course"&&<><div style={{margin:"14px 0"}}><b>Moyens de paiement acceptés</b><p style={{fontSize:12,color:"#68746d"}}>Pour une formation payante, cochez les moyens que vous acceptez.</p>{["Orange Money","MTN MoMo","Virement bancaire","Espèces","Autre"].map(method=><label key={method} style={{display:"flex",gap:8,alignItems:"center",margin:"8px 0"}}><input type="checkbox" checked={(form.payment_methods||[]).includes(method)} onChange={e=>setForm({...form,payment_methods:e.target.checked?[...(form.payment_methods||[]),method]:(form.payment_methods||[]).filter(v=>v!==method)})}/>{method}</label>)}</div><label style={{display:"block",margin:"12px 0"}}><span style={{display:"block",fontSize:13,fontWeight:700,marginBottom:5}}>Instructions de paiement (numéro, nom du bénéficiaire, banque, etc.)</span><textarea rows={4} value={form.payment_instructions||""} onChange={e=>setForm({...form,payment_instructions:e.target.value})} placeholder="Ex. Orange Money : 6XX XX XX XX — Nom : ..." style={{width:"100%",padding:10,border:"1px solid #ddd",borderRadius:8}}/></label></>}<div style={{display:"flex",gap:8,justifyContent:"flex-end"}}><button type="button" style={lightBtn} onClick={()=>setShowForm(false)}>Annuler</button><button disabled={busy} style={btn}>{busy?"Enregistrement…":"Enregistrer"}</button></div></form></div>}
  </section>;
}
