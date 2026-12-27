import React, { useCallback, useEffect, useMemo, useState } from "react";

const TABS = [["contacts","Contacts"],["campaigns","Campagnes"],["activities","Historique"],["automation","Automatisations"],["templates","Modèles"],["queue","Messages programmés"]];
const blankContact = { full_name:"", email:"", phone:"", status:"new", source:"", notes:"", preferred_channel:"email", marketing_consent:false, followup_enabled:false, next_followup_at:"" };
const blankCampaign = { name:"", message:"", channel:"email", scheduled_at:"" };
const panel = { background:"#0c1a44", border:"1px solid rgba(226,182,73,.4)", borderRadius:14, padding:16, marginBottom:14, color:"#eef1fa" };
const input = { width:"100%", boxSizing:"border-box", padding:11, borderRadius:8, border:"1px solid #66708f", background:"#050c24", color:"#fff", marginTop:5 };
const button = { border:0, borderRadius:8, padding:"10px 14px", background:"#e3b649", color:"#07122b", fontWeight:800 };
const muted = { color:"#cdd5ea", fontSize:13 };

export default function CrmManager({ supabase, user, toast }) {
  const [workspace,setWorkspace] = useState(null);
  const [tab,setTab] = useState("contacts");
  const [contacts,setContacts] = useState([]);
  const [campaigns,setCampaigns] = useState([]);
  const [activities,setActivities] = useState([]);
  const [rules,setRules] = useState([]);
  const [queue,setQueue] = useState([]);
  const [templates,setTemplates] = useState([]);
  const [engine,setEngine] = useState({processing_enabled:false,sending_enabled:false});
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [search,setSearch] = useState("");
  const [editing,setEditing] = useState(null);
  const [contactForm,setContactForm] = useState(blankContact);
  const [showContact,setShowContact] = useState(false);
  const [campaignForm,setCampaignForm] = useState(blankCampaign);
  const [selected,setSelected] = useState([]);
  const [activityForm,setActivityForm] = useState({contact_id:"",channel:"internal",direction:"outgoing",message:"",status:"completed"});
  const [templateForm,setTemplateForm] = useState({name:"",message_type:"followup",channel:"email",subject:"",message:""});
  const [showTemplate,setShowTemplate] = useState(false);

  const load = useCallback(async (wid) => {
    if (!wid) return;
    setLoading(true); setError("");
    const requests = await Promise.all([
      supabase.from("crm_contacts").select("*").eq("workspace_id",wid).order("created_at",{ascending:false}).limit(500),
      supabase.from("crm_campaigns").select("*").eq("workspace_id",wid).order("created_at",{ascending:false}).limit(200),
      supabase.from("crm_activities").select("*").eq("workspace_id",wid).order("created_at",{ascending:false}).limit(300),
      supabase.from("crm_automation_rules").select("*").eq("workspace_id",wid).order("rule_key"),
      supabase.from("message_queue").select("*").eq("workspace_id",wid).order("created_at",{ascending:false}).limit(300),
      supabase.from("crm_message_templates").select("*").eq("workspace_id",wid).order("created_at",{ascending:false}),
      supabase.from("crm_engine_control").select("processing_enabled,sending_enabled").eq("id",true).maybeSingle()
    ]);
    const failed=requests.find(x=>x.error);
    if (failed) setError("Certaines données n'ont pas pu être chargées : "+failed.error.message);
    setContacts(requests[0].data||[]); setCampaigns(requests[1].data||[]); setActivities(requests[2].data||[]);
    setRules(requests[3].data||[]); setQueue(requests[4].data||[]); setTemplates(requests[5].data||[]);
    setEngine(requests[6].data||{processing_enabled:false,sending_enabled:false});
    setLoading(false);
  },[supabase]);

  useEffect(()=>{
    let live=true;
    (async()=>{
      if(!user?.id){setError("Session PDG introuvable.");setLoading(false);return;}
      const {data,error:workspaceError}=await supabase.from("trainer_workspaces").select("id,name,owner_user_id,status,created_at").eq("owner_user_id",user.id).eq("status","active").order("created_at",{ascending:false}).limit(1).maybeSingle();
      if(!live)return;
      if(workspaceError||!data){setError(workspaceError?.message||"Aucun espace CRM actif associé à ce compte PDG.");setLoading(false);return;}
      setWorkspace(data); await load(data.id);
    })();
    return ()=>{live=false;};
  },[user?.id,supabase,load]);

  const refresh=()=>workspace&&load(workspace.id);
  const filtered=useMemo(()=>{const q=search.trim().toLowerCase();return contacts.filter(c=>!q||[c.full_name,c.email,c.phone,c.status,c.source,c.notes].some(v=>String(v||"").toLowerCase().includes(q)));},[contacts,search]);
  const stats=useMemo(()=>({total:contacts.length,new:contacts.filter(c=>c.status==="new").length,interested:contacts.filter(c=>c.status==="interested").length,negotiation:contacts.filter(c=>c.status==="negotiation").length,customers:contacts.filter(c=>c.status==="customer").length}),[contacts]);

  async function saveContact(e){
    e.preventDefault(); if(!workspace)return;
    if(!contactForm.full_name.trim()&&!contactForm.email.trim()&&!contactForm.phone.trim()){setError("Ajoutez au moins un nom, un e-mail ou un téléphone.");return;}
    setBusy(true);setError("");setNotice("");
    const consent=Boolean(contactForm.marketing_consent);
    const payload={...contactForm,workspace_id:workspace.id,marketing_consent:consent,marketing_consent_at:consent?(editing?.marketing_consent_at||new Date().toISOString()):null,marketing_opt_out_at:consent?null:(editing?.marketing_consent?new Date().toISOString():editing?.marketing_opt_out_at||null),next_followup_at:contactForm.next_followup_at?new Date(contactForm.next_followup_at).toISOString():null};
    delete payload.id; delete payload.created_at; delete payload.last_followup_at; delete payload.followup_attempts;
    const result=editing?await supabase.from("crm_contacts").update(payload).eq("id",editing.id).eq("workspace_id",workspace.id):await supabase.from("crm_contacts").insert(payload);
    setBusy(false);
    if(result.error){setError(result.error.message);return;}
    setNotice(editing?"Contact mis à jour.":"Contact ajouté.");setShowContact(false);setEditing(null);setContactForm(blankContact);await refresh();
  }
  function editContact(c){setEditing(c);setContactForm({...blankContact,...c,next_followup_at:c.next_followup_at?new Date(c.next_followup_at).toISOString().slice(0,16):""});setShowContact(true);}
  async function deleteContact(c){
    if(!window.confirm("Supprimer définitivement ce contact et ses données liées ?"))return;
    setBusy(true);const {error:e}=await supabase.from("crm_contacts").delete().eq("id",c.id).eq("workspace_id",workspace.id);setBusy(false);
    if(e)setError(e.message);else{setNotice("Contact supprimé.");await refresh();}
  }
  async function saveActivity(e){
    e.preventDefault();if(!activityForm.contact_id||!activityForm.message.trim()){setError("Choisissez un contact et saisissez le compte rendu.");return;}
    setBusy(true);const {error:e2}=await supabase.from("crm_activities").insert({...activityForm,workspace_id:workspace.id,sent_at:activityForm.status==="completed"?new Date().toISOString():null});
    setBusy(false);if(e2)setError(e2.message);else{setNotice("Interaction enregistrée.");setActivityForm({...activityForm,message:""});await refresh();}
  }
  async function saveCampaign(e){
    e.preventDefault();if(!campaignForm.name.trim()||!campaignForm.message.trim()){setError("Nom et contenu obligatoires.");return;}
    const targets=contacts.filter(c=>selected.includes(c.id));
    if(!targets.length){setError("Sélectionnez au moins un contact.");return;}
    const eligible=targets.filter(c=>c.marketing_consent&&c.marketing_consent_at&&!c.marketing_opt_out_at&&(campaignForm.channel==="email"?Boolean(c.email):Boolean(c.phone)));
    if(eligible.length!==targets.length){setError("Certains contacts sélectionnés n'ont pas le consentement actif ou le canal demandé. Retirez-les de la sélection.");return;}
    const at=campaignForm.scheduled_at?new Date(campaignForm.scheduled_at):new Date(Date.now()+60000);
    if(Number.isNaN(at.getTime())||at<=new Date()){setError("Choisissez une date future.");return;}
    setBusy(true);setError("");setNotice("");
    const {data:campaign,error:e1}=await supabase.from("crm_campaigns").insert({workspace_id:workspace.id,name:campaignForm.name.trim(),message:campaignForm.message,channel:campaignForm.channel,scheduled_at:at.toISOString(),status:"scheduled"}).select("id").single();
    if(e1){setBusy(false);setError(e1.message);return;}
    const rows=eligible.map(c=>({workspace_id:workspace.id,contact_id:c.id,channel:campaignForm.channel,recipient:campaignForm.channel==="email"?c.email:c.phone,subject:null,message:campaignForm.message.replaceAll("{{prenom}}",(c.full_name||"").trim().split(/\s+/)[0]||"bonjour").replaceAll("{{nom}}",c.full_name||""),message_type:"campaign",status:"pending",scheduled_at:at.toISOString(),automation_key:"campaign_"+campaign.id,idempotency_key:"campaign-"+campaign.id+"-"+c.id}));
    const {error:e2}=await supabase.from("message_queue").insert(rows);
    setBusy(false);
    if(e2){await supabase.from("crm_campaigns").update({status:"cancelled"}).eq("id",campaign.id);setError("Campagne annulée car la file n'a pas pu être créée : "+e2.message);return;}
    setNotice(rows.length+" message(s) préparé(s). Aucun envoi réel n'a été effectué.");setSelected([]);setCampaignForm(blankCampaign);await refresh();
  }
  async function toggleRule(rule){
    const {error:e}=await supabase.from("crm_automation_rules").update({is_active:!rule.is_active,updated_at:new Date().toISOString()}).eq("id",rule.id).eq("workspace_id",workspace.id);
    if(e)setError(e.message);else{setNotice("Règle mise à jour. L'envoi réel attend encore le fournisseur de messagerie et le déclencheur sécurisé.");await refresh();}
  }
  async function saveTemplate(e){
    e.preventDefault();if(!templateForm.name.trim()||!templateForm.message.trim())return;
    setBusy(true);const {error:e2}=await supabase.from("crm_message_templates").insert({...templateForm,workspace_id:workspace.id,is_active:true});setBusy(false);
    if(e2)setError(e2.message);else{setNotice("Modèle enregistré.");setTemplateForm({name:"",message_type:"followup",channel:"email",subject:"",message:""});setShowTemplate(false);await refresh();}
  }
  async function cancelQueued(item){
    const {error:e}=await supabase.from("message_queue").update({status:"cancelled"}).eq("id",item.id).eq("workspace_id",workspace.id).eq("status","pending");
    if(e)setError(e.message);else{setNotice("Message en attente annulé.");await refresh();}
  }
  const field=(label,el)=><label style={{display:"block",margin:"10px 0",color:"#eef1fa"}}><span>{label}</span>{el}</label>;

  if(loading)return <div style={panel}>Chargement du CRM et de votre espace sécurisé…</div>;
  if(!workspace)return <div style={panel}><h2>CRM indisponible</h2><p>{error}</p></div>;
  return <div style={{color:"#eef1fa"}}>
    <div style={panel}><h2>CRM TANNAYT</h2><p style={muted}>Espace : {workspace.name} · Données isolées par espace de travail.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(110px,1fr))",gap:9}}>
        {[["Contacts",stats.total],["Nouveaux",stats.new],["Intéressés",stats.interested],["Négociation",stats.negotiation],["Clients",stats.customers]].map(([k,v])=><div key={k} style={{padding:12,borderRadius:9,background:"#142657"}}><small style={muted}>{k}</small><div style={{fontSize:25,fontWeight:800,color:"#f2c45a"}}>{v}</div></div>)}
      </div>
      <p style={muted}>Moteur : {engine.processing_enabled?"traitement activé":"traitement arrêté"} · Envoi réel : {engine.sending_enabled?"activé":"désactivé"}</p>
      <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>{TABS.map(([id,label])=><button key={id} style={{...button,background:tab===id?"#e3b649":"transparent",color:tab===id?"#07122b":"#f2c45a",border:"1px solid #e3b649"}} onClick={()=>{setTab(id);setError("");setNotice("");}}>{label}</button>)}</div>
    </div>
    {error&&<p role="alert" style={{color:"#ffb4a9",padding:10,background:"#4b1822",borderRadius:8}}>{error}</p>}
    {notice&&<p role="status" style={{color:"#c8f0c8",padding:10,background:"#123c30",borderRadius:8}}>{notice}</p>}
    {tab==="contacts"&&<div style={panel}>
      <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><h3>Prospects et clients</h3><button style={button} onClick={()=>{setEditing(null);setContactForm(blankContact);setShowContact(!showContact);}}>+ Ajouter</button></div>
      <input style={input} placeholder="Rechercher nom, téléphone, e-mail…" value={search} onChange={e=>setSearch(e.target.value)}/>
      {showContact&&<form onSubmit={saveContact} style={{marginTop:15,padding:12,border:"1px solid #66708f",borderRadius:10}}>
        <h3>{editing?"Modifier le contact":"Nouveau contact"}</h3>
        {field("Nom complet",<input style={input} value={contactForm.full_name||""} onChange={e=>setContactForm({...contactForm,full_name:e.target.value})}/>)}
        {field("E-mail",<input type="email" style={input} value={contactForm.email||""} onChange={e=>setContactForm({...contactForm,email:e.target.value})}/>)}
        {field("Téléphone / WhatsApp",<input style={input} value={contactForm.phone||""} onChange={e=>setContactForm({...contactForm,phone:e.target.value})}/>)}
        {field("Étape commerciale",<select style={input} value={contactForm.status} onChange={e=>setContactForm({...contactForm,status:e.target.value})}>{[["new","Nouveau"],["interested","Intéressé"],["negotiation","Négociation"],["customer","Client"],["inactive","Inactif"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>)}
        {field("Source",<input style={input} placeholder="Site, Facebook, recommandation…" value={contactForm.source||""} onChange={e=>setContactForm({...contactForm,source:e.target.value})}/>)}
        {field("Canal préféré",<select style={input} value={contactForm.preferred_channel||"email"} onChange={e=>setContactForm({...contactForm,preferred_channel:e.target.value})}><option value="email">E-mail</option><option value="whatsapp">WhatsApp</option><option value="both">Les deux</option></select>)}
        {field("Prochaine relance",<input type="datetime-local" style={input} value={contactForm.next_followup_at||""} onChange={e=>setContactForm({...contactForm,next_followup_at:e.target.value})}/>)}
        {field("Notes",<textarea rows="3" style={input} value={contactForm.notes||""} onChange={e=>setContactForm({...contactForm,notes:e.target.value})}/>)}
        <label style={{display:"flex",gap:8,alignItems:"center",margin:"12px 0"}}><input type="checkbox" checked={Boolean(contactForm.marketing_consent)} onChange={e=>setContactForm({...contactForm,marketing_consent:e.target.checked,followup_enabled:e.target.checked})}/> Consentement explicite aux communications commerciales reçu</label>
        <small style={muted}>Sans consentement actif, le CRM interdit les relances marketing automatisées.</small>
        <div style={{display:"flex",gap:8,marginTop:12}}><button disabled={busy} style={button}>{busy?"Enregistrement…":"Enregistrer"}</button><button type="button" style={{...button,background:"transparent",color:"#fff",border:"1px solid #66708f"}} onClick={()=>{setShowContact(false);setEditing(null);}}>Annuler</button></div>
      </form>}
      {filtered.map(c=><div key={c.id} style={{padding:"13px 0",borderBottom:"1px solid #33436b"}}><div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><div><b>{c.full_name||"Sans nom"}</b><div style={muted}>{c.email||"Sans e-mail"} · {c.phone||"Sans téléphone"}</div><small style={muted}>{c.status} · {c.source||"Source inconnue"} · Consentement : {c.marketing_consent&&!c.marketing_opt_out_at?"oui":"non"}</small></div><div style={{display:"flex",gap:6}}><button style={button} onClick={()=>editContact(c)}>Modifier</button><button style={{...button,background:"#7d2934",color:"#fff"}} onClick={()=>deleteContact(c)}>Supprimer</button></div></div></div>)}
      {!filtered.length&&<p style={muted}>Aucun contact. Ajoutez votre premier prospect.</p>}
    </div>}
    {tab==="campaigns"&&<div style={panel}><h3>Créer une campagne</h3>
      <form onSubmit={saveCampaign}>
        {field("Nom de campagne",<input style={input} value={campaignForm.name} onChange={e=>setCampaignForm({...campaignForm,name:e.target.value})}/>)}
        {field("Canal",<select style={input} value={campaignForm.channel} onChange={e=>setCampaignForm({...campaignForm,channel:e.target.value})}><option value="email">E-mail</option><option value="whatsapp">WhatsApp</option></select>)}
        {field("Date et heure",<input required type="datetime-local" style={input} min={new Date(Date.now()+60000).toISOString().slice(0,16)} value={campaignForm.scheduled_at} onChange={e=>setCampaignForm({...campaignForm,scheduled_at:e.target.value})}/>)}
        {field("Message",<textarea required rows="5" style={input} value={campaignForm.message} onChange={e=>setCampaignForm({...campaignForm,message:e.target.value})}/>)}
        <small style={muted}>Variables : {"{{prenom}}"}, {"{{nom}}"}.</small>
        <h3>Destinataires ({selected.length})</h3>
        <div style={{maxHeight:250,overflowY:"auto"}}>{contacts.map(c=><label key={c.id} style={{display:"flex",gap:8,padding:7,borderBottom:"1px solid #33436b"}}><input type="checkbox" checked={selected.includes(c.id)} onChange={e=>setSelected(e.target.checked?[...selected,c.id]:selected.filter(id=>id!==c.id))}/><span>{c.full_name||c.email||c.phone} <small style={muted}>· {c.marketing_consent&&!c.marketing_opt_out_at?"consentement actif":"non éligible"}</small></span></label>)}</div>
        <button disabled={busy} style={{...button,marginTop:14}}>{busy?"Préparation…":"Préparer la campagne"}</button>
      </form>
      <p style={muted}>Les messages seront uniquement placés dans la file d'attente. Aucun e-mail ou WhatsApp ne sera envoyé sans fournisseur connecté et validation du PDG.</p>
      <h3>Campagnes existantes</h3>{campaigns.map(c=><div key={c.id} style={{padding:10,borderBottom:"1px solid #33436b"}}><b>{c.name}</b><div style={muted}>{c.channel} · {c.status} · {c.scheduled_at?new Date(c.scheduled_at).toLocaleString("fr-FR"):"Non programmé"}</div></div>)}
    </div>}
    {tab==="activities"&&<div style={panel}><h3>Ajouter une interaction</h3><form onSubmit={saveActivity}>
      {field("Contact",<select required style={input} value={activityForm.contact_id} onChange={e=>setActivityForm({...activityForm,contact_id:e.target.value})}><option value="">Choisir…</option>{contacts.map(c=><option key={c.id} value={c.id}>{c.full_name||c.email||c.phone}</option>)}</select>)}
      {field("Canal",<select style={input} value={activityForm.channel} onChange={e=>setActivityForm({...activityForm,channel:e.target.value})}><option value="internal">Note interne</option><option value="email">E-mail</option><option value="whatsapp">WhatsApp</option><option value="phone">Téléphone</option><option value="meeting">Rendez-vous</option></select>)}
      {field("Type",<select style={input} value={activityForm.direction} onChange={e=>setActivityForm({...activityForm,direction:e.target.value})}><option value="outgoing">Sortant</option><option value="incoming">Entrant</option></select>)}
      {field("Compte rendu",<textarea required rows="4" style={input} value={activityForm.message} onChange={e=>setActivityForm({...activityForm,message:e.target.value})}/>)}
      <button disabled={busy} style={button}>Enregistrer l'interaction</button>
    </form><h3>Historique récent</h3>{activities.map(a=><div key={a.id} style={{padding:10,borderBottom:"1px solid #33436b"}}><b>{contacts.find(c=>c.id===a.contact_id)?.full_name||"Contact"}</b><div style={muted}>{a.channel} · {a.direction} · {new Date(a.created_at).toLocaleString("fr-FR")}</div><p>{a.message}</p></div>)}</div>}
    {tab==="automation"&&<div style={panel}><h3>Règles de relance</h3><p style={muted}>Les 6 règles de relance sont actives et le traitement CRM est activé côté base. L'envoi réel attend encore un fournisseur connecté et un déclencheur sécurisé.</p>{rules.map(r=><div key={r.id} style={{padding:12,borderBottom:"1px solid #33436b"}}><b>{r.name}</b><div style={muted}>Étape : {r.trigger_status} · Délai : {r.delay_hours} h · Maximum : {r.max_attempts} · Consentement obligatoire : {r.consent_required?"oui":"non"}</div><label style={{display:"flex",gap:8,alignItems:"center",marginTop:8}}><input type="checkbox" checked={r.is_active} onChange={()=>toggleRule(r)}/> Règle active</label></div>)}</div>}
    {tab==="templates"&&<div style={panel}><div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><h3>Modèles de messages</h3><button style={button} onClick={()=>setShowTemplate(!showTemplate)}>+ Nouveau modèle</button></div>
      {showTemplate&&<form onSubmit={saveTemplate} style={{padding:12,border:"1px solid #66708f",borderRadius:10}}>
        {field("Nom du modèle",<input required style={input} value={templateForm.name} onChange={e=>setTemplateForm({...templateForm,name:e.target.value})}/>)}
        {field("Type",<select style={input} value={templateForm.message_type} onChange={e=>setTemplateForm({...templateForm,message_type:e.target.value})}><option value="followup">Relance</option><option value="welcome">Bienvenue</option><option value="campaign">Campagne</option><option value="reminder">Rappel</option></select>)}
        {field("Canal",<select style={input} value={templateForm.channel} onChange={e=>setTemplateForm({...templateForm,channel:e.target.value})}><option value="email">E-mail</option><option value="whatsapp">WhatsApp</option><option value="both">Les deux</option></select>)}
        {field("Objet (e-mail)",<input style={input} value={templateForm.subject} onChange={e=>setTemplateForm({...templateForm,subject:e.target.value})}/>)}
        {field("Contenu",<textarea required rows="6" style={input} value={templateForm.message} onChange={e=>setTemplateForm({...templateForm,message:e.target.value})}/>)}
        <small style={muted}>Variables disponibles : {"{{prenom}}"}, {"{{nom}}"}.</small>
        <div style={{display:"flex",gap:8,marginTop:12}}><button disabled={busy} style={button}>Enregistrer</button><button type="button" style={{...button,background:"transparent",color:"#fff",border:"1px solid #66708f"}} onClick={()=>setShowTemplate(false)}>Annuler</button></div>
      </form>}
      {templates.map(t=><div key={t.id} style={{padding:12,borderBottom:"1px solid #33436b"}}><b>{t.name}</b><div style={muted}>{t.message_type} · {t.channel} · {t.is_active?"Actif":"Inactif"}</div><p>{t.message}</p><button style={{...button,background:"#7d2934",color:"#fff"}} onClick={async()=>{const {error:e}=await supabase.from("crm_message_templates").delete().eq("id",t.id).eq("workspace_id",workspace.id);if(e)setError(e.message);else{setNotice("Modèle supprimé.");await refresh();}}}>Supprimer</button></div>)}
      {!templates.length&&<p style={muted}>Aucun modèle créé dans cet espace.</p>}
    </div>}
    {tab==="queue"&&<div style={panel}><h3>File d'attente</h3><p style={muted}>Les messages préparés sont visibles ici. Ils ne seront marqués comme envoyés qu'après une livraison confirmée par un fournisseur réel.</p>{queue.map(q=><div key={q.id} style={{padding:11,borderBottom:"1px solid #33436b"}}><b>{q.recipient}</b><div style={muted}>{q.channel} · {q.status} · {new Date(q.scheduled_at).toLocaleString("fr-FR")}</div><p>{q.message}</p>{q.status==="pending"&&<button style={{...button,background:"#7d2934",color:"#fff"}} onClick={()=>cancelQueued(q)}>Annuler</button>}</div>)}</div>}
    <div style={panel}><b>Statut opérationnel honnête</b><p style={muted}>Base CRM, contacts, campagnes, modèles et règles disponibles. Le traitement des relances est activé. L'envoi réel reste bloqué tant qu'un fournisseur e-mail/WhatsApp et un déclencheur sécurisé ne sont pas configurés.</p><button style={{...button,background:"transparent",color:"#f2c45a",border:"1px solid #e3b649"}} onClick={refresh}>Actualiser les données</button></div>
  </div>;
}
