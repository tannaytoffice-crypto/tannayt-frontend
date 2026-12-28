import React, { useEffect, useMemo, useState } from "react";

/** Vue PDG en lecture seule des espaces Coach et Client. Les données sont filtrées par compte sélectionné. */
export default function CoachClientOversight({ supabase }) {
  const [kind, setKind] = useState("trainer");
  const [people, setPeople] = useState([]);
  const [selected, setSelected] = useState("");
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedPerson = useMemo(() => people.find(p => p.id === selected) || null, [people, selected]);
  const fmt = value => value ? new Date(value).toLocaleDateString("fr-FR") : "—";
  const count = value => Array.isArray(value) ? value.length : 0;
  const card = {background:"#fff",border:"1px solid #e7e9e2",borderRadius:14,padding:16,marginBottom:14};
  const button = active => ({border:"1px solid #d8e1d9",borderRadius:10,padding:"9px 13px",background:active?"#18372d":"#fff",color:active?"#fff":"#18372d",fontWeight:700});

  async function loadPeople(nextKind=kind) {
    setLoading(true); setError("");
    const {data,error:err}=await supabase.from("profiles").select("id,full_name,email,phone,role,created_at,preferred_channel,communication_consent").eq("role",nextKind).order("created_at",{ascending:false}).limit(250);
    if(err){setError("Impossible de charger les comptes : "+err.message);setPeople([]);setSelected("");}
    else {setPeople(data||[]);setSelected(current => (data||[]).some(p=>p.id===current)?current:(data||[])[0]?.id||"");}
    setLoading(false);
  }
  useEffect(()=>{loadPeople(kind);},[kind]);

  async function loadDetails(person) {
    if(!person)return;
    setDetailLoading(true);setError("");
    if(person.role==="trainer"){
      const {data:members,error:memberError}=await supabase.from("trainer_workspace_members").select("workspace_id,member_role,status,trainer_workspaces(id,name,status,created_at)").eq("user_id",person.id);
      if(memberError){setError("Lecture de l'espace Coach impossible : "+memberError.message);setDetails(null);setDetailLoading(false);return;}
      const workspace=(members||[]).map(m=>Array.isArray(m.trainer_workspaces)?m.trainer_workspaces[0]:m.trainer_workspaces).find(Boolean)||null;
      if(!workspace){setDetails({workspace:null,courses:[],enrollments:[],requests:[],attendance:[],sessions:[],payments:[]});setDetailLoading(false);return;}
      const wid=workspace.id;
      const [courses,enrollments,requests,attendance,sessions,payments]=await Promise.all([
        supabase.from("trainer_courses").select("id,title,status,price,currency,created_at").eq("workspace_id",wid).order("created_at",{ascending:false}),
        supabase.from("trainer_enrollments").select("id,status,course_id,enrolled_at,agreed_amount,currency,trainer_courses(title),crm_contacts:crm_contacts!trainer_enrollments_student_contact_id_workspace_id_fkey(full_name,email)").eq("workspace_id",wid).order("enrolled_at",{ascending:false}).limit(200),
        supabase.from("trainer_enrollment_requests").select("id,status,student_name,student_email,created_at,trainer_courses(title)").eq("workspace_id",wid).order("created_at",{ascending:false}).limit(200),
        supabase.from("trainer_attendance").select("id,attendance_status,marked_at,trainer_enrollments!trainer_attendance_enrollment_id_workspace_id_fkey(crm_contacts:crm_contacts!trainer_enrollments_student_contact_id_workspace_id_fkey(full_name))").eq("workspace_id",wid).order("marked_at",{ascending:false}).limit(300),
        supabase.from("trainer_sessions").select("id,title,starts_at,status").eq("workspace_id",wid).order("starts_at",{ascending:false}).limit(100),
        supabase.from("trainer_payments").select("id,amount,currency,status,paid_at,created_at").eq("workspace_id",wid).order("created_at",{ascending:false}).limit(200)
      ]);
      const failed=[courses,enrollments,requests,attendance,sessions,payments].find(x=>x.error);
      if(failed) setError("Certaines statistiques Coach ne sont pas accessibles : "+failed.error.message);
      setDetails({workspace,courses:courses.data||[],enrollments:enrollments.data||[],requests:requests.data||[],attendance:attendance.data||[],sessions:sessions.data||[],payments:payments.data||[]});
    } else {
      const [orders,access,requests,projects,notifications]=await Promise.all([
        supabase.from("formation_orders").select("id,title_snapshot,amount,currency,status,created_at").eq("user_id",person.id).order("created_at",{ascending:false}).limit(100),
        supabase.from("formation_access").select("id,granted_at,formations(title)").eq("user_id",person.id).order("granted_at",{ascending:false}).limit(100),
        supabase.from("client_requests").select("id,title,status,created_at,preferred_channel").eq("user_id",person.id).order("created_at",{ascending:false}).limit(100),
        supabase.from("client_projects").select("id,title,status,progress,created_at,updated_at,due_at").eq("request_id", "00000000-0000-0000-0000-000000000000").limit(1),
        supabase.from("notifications").select("id,title,type,is_read,created_at").eq("user_id",person.id).order("created_at",{ascending:false}).limit(100)
      ]);
      // Les projets sont rattachés aux demandes ; on les récupère via les identifiants de demandes du client.
      let clientProjects=[];
      const requestIds=(requests.data||[]).map(x=>x.id);
      if(requestIds.length){const {data:pr,error:prError}=await supabase.from("client_projects").select("id,request_id,title,status,progress,created_at,updated_at,due_at").in("request_id",requestIds).order("created_at",{ascending:false});if(prError)setError("Lecture des projets client impossible : "+prError.message);clientProjects=pr||[];}
      const failed=[orders,access,requests,notifications].find(x=>x.error);
      if(failed)setError("Certaines données Client ne sont pas accessibles : "+failed.error.message);
      setDetails({orders:orders.data||[],access:access.data||[],requests:requests.data||[],projects:clientProjects,notifications:notifications.data||[]});
    }
    setDetailLoading(false);
  }
  useEffect(()=>{if(selectedPerson)loadDetails(selectedPerson);else setDetails(null);},[selectedPerson?.id]);

  const Stat=({label,value})=><div style={{background:"#f5f7f3",borderRadius:10,padding:12}}><div style={{fontSize:12,color:"#68746d"}}>{label}</div><strong style={{fontSize:23}}>{value}</strong></div>;
  const rows=(items,render,empty)=><div>{items.map(render)}{!items.length&&<p style={{color:"#68746d"}}>{empty}</p>}</div>;

  return <section>
    <div style={{...card,background:"#f5f7f3"}}><b>Observation PDG · Lecture seule</b><p style={{margin:"6px 0 0",color:"#68746d"}}>Consulte les espaces et les activités enregistrées. Aucun message, paiement ou statut ne peut être modifié depuis cet écran.</p></div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
      <button style={button(kind==="trainer")} onClick={()=>setKind("trainer")}>Comptes Coach</button>
      <button style={button(kind==="client")} onClick={()=>setKind("client")}>Comptes Client</button>
      <button style={button(false)} onClick={()=>loadPeople(kind)}>Actualiser</button>
    </div>
    {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}
    <div style={{display:"grid",gridTemplateColumns:"minmax(220px,0.8fr) minmax(0,2fr)",gap:14,alignItems:"start"}}>
      <div style={card}><h3 style={{marginTop:0}}>{kind==="trainer"?"Liste des Coachs":"Liste des clients"} ({people.length})</h3>
        {loading?<p>Chargement…</p>:rows(people,p=><button key={p.id} onClick={()=>setSelected(p.id)} style={{display:"block",width:"100%",textAlign:"left",padding:11,marginBottom:7,borderRadius:9,border:selected===p.id?"2px solid #285545":"1px solid #e7e9e2",background:selected===p.id?"#eef3ed":"#fff",color:"#18372d"}}><b>{p.full_name||"Nom non renseigné"}</b><small style={{display:"block",color:"#68746d",overflowWrap:"anywhere"}}>{p.email||p.phone||"Coordonnées absentes"}</small><small style={{color:"#68746d"}}>Compte créé le {fmt(p.created_at)}</small></button>,"Aucun compte dans cette catégorie.")}
      </div>
      <div>
        {!selectedPerson?<div style={card}>Sélectionne un compte pour consulter son aperçu.</div>:<div style={card}>
          <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",alignItems:"start"}}><div><div style={{fontSize:12,color:"#68746d"}}>APERÇU DU COMPTE {kind==="trainer"?"COACH":"CLIENT"}</div><h2 style={{margin:"5px 0"}}>{selectedPerson.full_name||"Nom non renseigné"}</h2><div>{selectedPerson.email||"E-mail absent"} · {selectedPerson.phone||"Téléphone absent"}</div><small style={{color:"#68746d"}}>Inscrit le {fmt(selectedPerson.created_at)} · Canal : {selectedPerson.preferred_channel||"non défini"} · Consentement communication : {selectedPerson.communication_consent?"oui":"non"}</small></div></div>
          {detailLoading?<p>Chargement de l'activité…</p>:!details?<p>Aucune donnée détaillée disponible.</p>:kind==="trainer"?<>
            <h3>Espace professionnel</h3><p>{details.workspace?details.workspace.name+" · "+details.workspace.status:"Aucun espace Coach associé."}</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(115px,1fr))",gap:8,margin:"14px 0"}}>
              <Stat label="Formations créées" value={count(details.courses)}/><Stat label="Élèves inscrits" value={count(details.enrollments)}/><Stat label="Demandes reçues" value={count(details.requests)}/><Stat label="Séances" value={count(details.sessions)}/><Stat label="Présences suivies" value={count(details.attendance)}/><Stat label="Paiements enregistrés" value={count(details.payments)}/>
            </div>
            <h3>Formations et état</h3>{rows(details.courses,c=><div key={c.id} style={{padding:"9px 0",borderBottom:"1px solid #eee"}}><b>{c.title}</b> · {c.status} · {Number(c.price||0).toLocaleString("fr-FR")} {c.currency||"GNF"}</div>,"Aucune formation enregistrée.")}
            <h3>Dernières inscriptions</h3>{rows(details.enrollments.slice(0,12),e=><div key={e.id} style={{padding:"8px 0",borderBottom:"1px solid #eee"}}>{e.crm_contacts?.full_name||"Élève"} · {e.trainer_courses?.title||"Formation"} · {e.status} · {fmt(e.enrolled_at)}</div>,"Aucune inscription confirmée.")}
            <h3>Demandes d'inscription</h3>{rows(details.requests.slice(0,10),e=><div key={e.id} style={{padding:"8px 0",borderBottom:"1px solid #eee"}}>{e.student_name||e.student_email||"Candidat"} · {e.trainer_courses?.title||"Formation"} · {e.status} · {fmt(e.created_at)}</div>,"Aucune demande reçue.")}
            <h3>Présence récente</h3>{rows(details.attendance.slice(0,12),a=><div key={a.id} style={{padding:"8px 0",borderBottom:"1px solid #eee"}}>{a.trainer_enrollments?.crm_contacts?.full_name||"Élève"} · {a.attendance_status} · {fmt(a.marked_at)}</div>,"Aucune présence enregistrée.")}
          </>:<>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(115px,1fr))",gap:8,margin:"14px 0"}}>
              <Stat label="Formations achetées" value={count(details.orders)}/><Stat label="Accès formations" value={count(details.access)}/><Stat label="Demandes" value={count(details.requests)}/><Stat label="Projets" value={count(details.projects)}/><Stat label="Notifications" value={count(details.notifications)}/><Stat label="Non lues" value={details.notifications.filter(n=>!n.is_read).length}/>
            </div>
            <h3>Formations et commandes</h3>{rows(details.orders,o=><div key={o.id} style={{padding:"8px 0",borderBottom:"1px solid #eee"}}>{o.title_snapshot} · {o.status} · {Number(o.amount||0).toLocaleString("fr-FR")} {o.currency} · {fmt(o.created_at)}</div>,"Aucune commande de formation.")}
            <h3>Accès actifs</h3>{rows(details.access,a=><div key={a.id} style={{padding:"8px 0",borderBottom:"1px solid #eee"}}>{a.formations?.title||"Formation"} · accordé le {fmt(a.granted_at)}</div>,"Aucun accès de formation.")}
            <h3>Demandes envoyées</h3>{rows(details.requests,r=><div key={r.id} style={{padding:"8px 0",borderBottom:"1px solid #eee"}}>{r.title} · {r.status} · {r.preferred_channel||"canal non précisé"} · {fmt(r.created_at)}</div>,"Aucune demande envoyée.")}
            <h3>Projets suivis</h3>{rows(details.projects,p=><div key={p.id} style={{padding:"8px 0",borderBottom:"1px solid #eee"}}>{p.title} · {p.status} · {p.progress||0}% · {fmt(p.updated_at)}</div>,"Aucun projet associé.")}
            <h3>Notifications</h3>{rows(details.notifications.slice(0,12),n=><div key={n.id} style={{padding:"8px 0",borderBottom:"1px solid #eee"}}>{n.title} · {n.is_read?"lue":"non lue"} · {fmt(n.created_at)}</div>,"Aucune notification.")}
          </>}
        </div>}
      </div>
    </div>
  </section>;
}
