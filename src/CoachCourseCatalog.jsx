import React,{useEffect,useState} from "react";

const money=n=>new Intl.NumberFormat("fr-FR").format(Number(n||0))+" GNF";
const statusLabel=s=>({pending:"En attente du Coach",awaiting_payment:"Paiement à effectuer",payment_submitted:"Paiement à vérifier",accepted:"Inscription acceptée",rejected:"Demande refusée",cancelled:"Annulée"}[s]||s);

export default function CoachCourseCatalog({supabase,session,profile,onLogin,onRefresh}) {
  const [courses,setCourses]=useState([]),[loading,setLoading]=useState(true),[selected,setSelected]=useState(null);
  const [form,setForm]=useState({student_name:"",student_email:"",student_phone:"",message:""});
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  useEffect(()=>{load();},[]);
  useEffect(()=>{if(profile)setForm(v=>({...v,student_name:profile.full_name||v.student_name,student_email:profile.email||session?.user?.email||v.student_email,student_phone:profile.phone||v.student_phone}));},[profile,session?.user?.email]);
  async function load(){
    setLoading(true);setError("");
    const {data,error}=await supabase.from("trainer_courses")
      .select("id,workspace_id,title,description,price,currency,payment_methods,created_at")
      .eq("status","active").order("created_at",{ascending:false});
    if(error)setError(error.message);
    setCourses(data||[]);setLoading(false);
  }
  async function submit(e){
    e.preventDefault();
    if(!session?.user){onLogin?.();return;}
    if(profile?.role&&profile.role!=="client"){setError("Seuls les comptes Client peuvent demander une inscription à une formation.");return;}
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("trainer_enrollment_requests").insert({
      workspace_id:selected.workspace_id,course_id:selected.id,student_user_id:session.user.id,
      student_name:form.student_name.trim(),student_email:form.student_email.trim(),
      student_phone:form.student_phone.trim()||null,message:form.message.trim()||null
    });
    setBusy(false);
    if(error){setError(error.code==="23505"?"Vous avez déjà une demande en cours ou une inscription acceptée pour cette formation.":error.message);return;}
    setSelected(null);setNotice("Votre demande a été envoyée au Coach. Vous pourrez suivre sa réponse dans votre espace Client.");
    onRefresh?.();
  }
  return <section className="section" style={{paddingTop:12}}>
    <div className="section-heading"><div><div className="eyebrow">FORMATIONS DES COACHS</div><h2>Apprenez avec nos Coachs</h2><p className="muted">Choisissez une formation, envoyez votre demande et suivez la réponse dans votre espace Client.</p></div><button className="text-btn" onClick={load}>Actualiser</button></div>
    {notice&&<p role="status" style={{color:"#28613f"}}>{notice}</p>}{error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}
    {loading?<p>Chargement des formations…</p>:courses.length?<div className="feature-grid">
      {courses.map(c=><article className="panel" key={c.id}><div className="eyebrow">FORMATION COACH</div><h3>{c.title}</h3><p className="muted" style={{whiteSpace:"pre-wrap"}}>{c.description||"Contactez le Coach pour en savoir plus sur le programme."}</p><b>{Number(c.price)>0?money(c.price):"Gratuite"}</b>{Number(c.price)>0&&(c.payment_methods||[]).length>0&&<p className="muted" style={{fontSize:13}}>Moyens acceptés : {(c.payment_methods||[]).join(", ")}</p>}<div style={{marginTop:16}}><button className="solid-btn" onClick={()=>{if(!session?.user){onLogin?.();return;}setSelected(c);setError("");}}>Demander une inscription</button></div></article>)}
    </div>:<div className="panel"><p className="muted">Aucune formation de Coach n'est actuellement publiée. Revenez bientôt.</p></div>}
    {selected&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&!busy&&setSelected(null)}><div className="modal">
      <button className="modal-close" onClick={()=>setSelected(null)}>×</button><div className="modal-kicker">DEMANDE D'INSCRIPTION</div><h2>{selected.title}</h2><p className="muted">Votre demande sera envoyée au Coach. Elle ne vaut pas encore confirmation d'inscription ni paiement.</p>
      <form className="form-stack" onSubmit={submit}>
        <Field label="Nom complet" value={form.student_name} onChange={v=>setForm({...form,student_name:v})} required/>
        <Field label="Adresse e-mail" type="email" value={form.student_email} onChange={v=>setForm({...form,student_email:v})} required/>
        <Field label="Téléphone" value={form.student_phone} onChange={v=>setForm({...form,student_phone:v})}/>
        <label className="field"><span>Message au Coach (facultatif)</span><textarea rows="3" value={form.message} onChange={e=>setForm({...form,message:e.target.value})}/></label>
        {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}
        <button className="solid-btn full" disabled={busy}>{busy?"Envoi…":"Envoyer ma demande"}</button>
      </form>
    </div></div>}
  </section>;
}
function Field({label,value,onChange,type="text",required=false}){return <label className="field"><span>{label}</span><input type={type} value={value} onChange={e=>onChange(e.target.value)} required={required}/></label>;}
