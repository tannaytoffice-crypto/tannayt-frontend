import React, { useEffect, useState } from "react";

export default function CoachMeetings({ supabase, workspace }) {
  const [sessions,setSessions]=useState([]);
  const [courses,setCourses]=useState([]);
  const [courseId,setCourseId]=useState("");
  const [selected,setSelected]=useState("");
  const [channel,setChannel]=useState("Google Meet");
  const [title,setTitle]=useState("");
  const [startsAt,setStartsAt]=useState(new Date(Date.now()+3600000).toISOString().slice(0,16));
  const [link,setLink]=useState("");
  const [transcript,setTranscript]=useState("");
  const [minutes,setMinutes]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const panel={background:"#fff",border:"1px solid #e8e1d4",borderRadius:14,padding:16,marginBottom:14};
  const input={width:"100%",padding:10,border:"1px solid #d8d1c4",borderRadius:8,boxSizing:"border-box"};
  const button={border:0,borderRadius:9,padding:"10px 14px",background:"#10243f",color:"#fff",fontWeight:700};
  const light={border:"1px solid #d8d1c4",borderRadius:8,padding:"9px 12px",background:"#fff",color:"#10243f",fontWeight:600};
  async function load(){
    if(!workspace?.id)return;
    const [{data,error},{data:courseRows,error:courseError}]=await Promise.all([
      supabase.from("trainer_sessions").select("*").eq("workspace_id",workspace.id).order("starts_at",{ascending:false}),
      supabase.from("trainer_courses").select("id,title").eq("workspace_id",workspace.id).order("created_at",{ascending:false})
    ]);
    if(error||courseError){setError(error?.message||courseError?.message);return;}
    setSessions(data||[]);setCourses(courseRows||[]);if(!courseId&&courseRows?.[0]?.id)setCourseId(courseRows[0].id);
  }
  useEffect(()=>{load();},[workspace?.id]);
  async function createSession(e){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    const {data,error}=await supabase.from("trainer_sessions").insert({
      workspace_id:workspace.id,course_id:courseId,title,starts_at:new Date(startsAt).toISOString(),
      location:link.trim()?channel+" | "+link.trim():channel,notes:"Canal de formation : "+channel
    }).select("*").single();
    setBusy(false);
    if(error){setError(error.message);return;}
    setSessions(old=>[...old,data]);setSelected(data.id);setTitle("");setLink("");setNotice("Séance créée.");
  }
  function makeDraft(){
    if(!transcript.trim()){setError("Ajoutez d'abord une transcription ou des notes de réunion.");return;}
    const source=transcript.trim();
    const lines=source.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const extract=(labels)=>{
      const pattern=new RegExp("^("+labels.join("|")+")\\s*[:：-]\\s*(.+)$","i");
      return lines.map(line=>line.match(pattern)?.[2]?.trim()).filter(Boolean);
    };
    const list=(items,fallback)=>items.length?items.map(x=>"- "+x).join("\n"):fallback;
    const session=sessions.find(s=>s.id===selected);
    const participants=extract(["participants","présents","presents","présentes","presentes"]);
    const objectives=extract(["objet","sujet","objectif"]);
    const decisions=extract(["décision","décisions","decision","decisions"]);
    const actions=extract(["action","actions","à faire","a faire","tâche","taches","responsable"]);
    const pending=extract(["en attente","point en attente","à clarifier","a clarifier","question ouverte"]);
    setMinutes("PROCÈS-VERBAL — BROUILLON\n\nSéance : "+(session?.title||"À préciser")+
      "\nDate : "+(session?.starts_at?new Date(session.starts_at).toLocaleString("fr-FR"):"À préciser")+
      "\nCanal : "+(session?.location||"À préciser")+
      "\n\n1. OBJET DE LA RÉUNION\n"+list(objectives,"À compléter après vérification.")+
      "\n\n2. PARTICIPANTS\n"+list(participants,"À confirmer par le Coach.")+
      "\n\n3. NOTES / TRANSCRIPTION À SYNTHÉTISER\n"+source+
      "\n\n4. DÉCISIONS REPÉRÉES\n"+list(decisions,"Aucune ligne explicitement marquée « Décision : » n'a été repérée.")+
      "\n\n5. ACTIONS REPÉRÉES\n"+list(actions,"Aucune ligne explicitement marquée « Action : » ou « À faire : » n'a été repérée.")+
      "\n\n6. POINTS EN ATTENTE\n"+list(pending,"À compléter.")+
      "\n\nMéthode : repérage local des lignes explicitement étiquetées (objet, participants, décision, action, attente). Ce brouillon n'est pas une synthèse sémantique par IA. Le Coach doit vérifier chaque élément avant validation.");
    setError("");setNotice("Brouillon préparé. Les éléments étiquetés ont été repérés localement ; vérifiez-les.");
  }
  async function saveMinutes(){
    const session=sessions.find(s=>s.id===selected);
    if(!session){setError("Choisissez une séance à laquelle rattacher le procès-verbal.");return;}
    setBusy(true);setError("");setNotice("");
    const marker="\n\n--- PROCÈS-VERBAL TANNAYT ---\n";
    const base=(session.notes||"").split(marker)[0];
    const notes=base+marker+minutes;
    const {error}=await supabase.from("trainer_sessions").update({notes}).eq("id",session.id).eq("workspace_id",workspace.id);
    setBusy(false);
    if(error){setError(error.message);return;}
    setSessions(old=>old.map(s=>s.id===session.id?{...s,notes}:s));setNotice("Brouillon de procès-verbal enregistré dans votre espace privé.");
  }
  async function readFile(file){
    if(!file)return;
    if(file.size>5*1024*1024){setError("Fichier trop volumineux (maximum 5 Mo).");return;}
    if(!/\.(txt|md|vtt|srt)$/i.test(file.name)){setError("Pour le moment, importez une transcription texte (.txt, .md, .vtt ou .srt).");return;}
    const text=await file.text();setTranscript(text);setError("");setNotice("Transcription importée. Vous pouvez préparer le brouillon.");
  }
  return <section style={{color:"#14243a"}}>
    <div style={panel}>
      <h2>Réunions et procès-verbaux avec Lia</h2>
      <p>Planifiez vos séances, indiquez le canal choisi et conservez les comptes rendus dans votre espace Coach privé.</p>
      <form onSubmit={createSession}>
        <label style={{display:"block",margin:"12px 0"}}>Titre de la séance<input required style={input} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ex. : Introduction au commerce en ligne"/></label>
        <label style={{display:"block",margin:"12px 0"}}>Formation associée<select required style={input} value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Choisir une formation</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
        <label style={{display:"block",margin:"12px 0"}}>Canal de formation<select style={input} value={channel} onChange={e=>setChannel(e.target.value)}>{["Google Meet","WhatsApp","Zoom","Microsoft Teams","Présentiel","Autre"].map(x=><option key={x}>{x}</option>)}</select></label>
        <label style={{display:"block",margin:"12px 0"}}>Date et heure<input required type="datetime-local" style={input} value={startsAt} onChange={e=>setStartsAt(e.target.value)}/></label>
        <label style={{display:"block",margin:"12px 0"}}>Lien de réunion ou lieu (facultatif)<input style={input} value={link} onChange={e=>setLink(e.target.value)} placeholder="Lien Meet, invitation WhatsApp ou adresse"/></label>
        <button disabled={busy||!courses.length} style={button}>{busy?"Enregistrement…":courses.length?"Créer la séance":"Créez d’abord une formation"}</button>
      </form>
    </div>
    <div style={panel}>
      <h3>Préparer un procès-verbal</h3>
      <label style={{display:"block",margin:"12px 0"}}>Séance concernée<select style={input} value={selected} onChange={e=>{setSelected(e.target.value);setMinutes("");}}><option value="">Choisir une séance</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.title} — {new Date(s.starts_at).toLocaleString("fr-FR")}</option>)}</select></label>
      <label style={{display:"block",margin:"12px 0"}}>Importer une transcription texte<input type="file" accept=".txt,.md,.vtt,.srt,text/plain" onChange={e=>readFile(e.target.files?.[0])}/><small>Formats texte uniquement, 5 Mo maximum. Les fichiers audio/vidéo ne sont pas transcrits automatiquement dans cette version.</small></label>
      <label style={{display:"block",margin:"12px 0"}}>Ou coller la transcription / les notes<textarea rows={8} style={input} value={transcript} onChange={e=>setTranscript(e.target.value)} placeholder="Collez ici la transcription de la réunion ou vos notes…"/></label>
      <button type="button" style={button} onClick={makeDraft}>Préparer le brouillon du procès-verbal</button>
      {minutes&&<><label style={{display:"block",margin:"14px 0"}}>Brouillon modifiable<textarea rows={16} style={input} value={minutes} onChange={e=>setMinutes(e.target.value)}/></label><button type="button" disabled={busy} style={button} onClick={saveMinutes}>{busy?"Enregistrement…":"Enregistrer le brouillon"}</button></>}
    </div>
    <div style={{...panel,background:"#fff9e9"}}>
      <b>Limites actuelles :</b> Lia ne rejoint pas encore les appels Meet ou WhatsApp et ne les écoute pas en direct. Cette version prépare un brouillon à partir d'une transcription ou de notes fournies par le Coach ; elle ne prétend pas extraire automatiquement les décisions. Informez les participants et obtenez leur accord avant tout enregistrement ou partage de transcription.
    </div>
    {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}{notice&&<p role="status">{notice}</p>}
  </section>;
}
