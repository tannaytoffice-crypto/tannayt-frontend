import React, { useEffect, useState } from "react";

export default function CoachPublicProfileManager({ supabase, workspace, user }) {
  const [profile,setProfile]=useState(null);
  const [form,setForm]=useState({display_name:"",headline:"",bio:"",avatar_url:"",contact_url:"",specialties:"",public_consent:false});
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");

  useEffect(()=>{load();},[workspace?.id,user?.id]);
  async function load(){
    if(!workspace?.id||!user?.id)return;
    setLoading(true);setError("");
    const {data,error}=await supabase.from("coach_public_profiles").select("*").eq("workspace_id",workspace.id).eq("user_id",user.id).maybeSingle();
    if(error){setError(error.message);setLoading(false);return;}
    setProfile(data);
    setForm({
      display_name:data?.display_name||user.user_metadata?.full_name||user.email?.split("@")[0]||"",
      headline:data?.headline||"",bio:data?.bio||"",avatar_url:data?.avatar_url||"",contact_url:data?.contact_url||"",
      specialties:(data?.specialties||[]).join(", "),public_consent:!!data?.public_consent
    });
    setLoading(false);
  }
  async function save(e){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    const payload={
      workspace_id:workspace.id,user_id:user.id,display_name:form.display_name.trim(),
      headline:form.headline.trim()||null,bio:form.bio.trim()||null,
      avatar_url:form.avatar_url.trim()||null,contact_url:form.contact_url.trim()||null,
      specialties:form.specialties.split(",").map(x=>x.trim()).filter(Boolean).slice(0,12),
      public_consent:form.public_consent,
      submitted_at:form.public_consent?(profile?.submitted_at||new Date().toISOString()):null
    };
    const {data,error}=await supabase.from("coach_public_profiles").upsert(payload,{onConflict:"workspace_id"}).select("*").single();
    setBusy(false);
    if(error){setError(error.message);return;}
    setProfile(data);
    setNotice(data.approved_at&&data.is_published?"Profil public enregistré.":data.public_consent?"Profil envoyé à la direction pour validation.":"Profil enregistré et conservé privé.");
  }
  if(loading)return <p>Chargement de votre profil…</p>;
  return <section style={{color:"#14243a",maxWidth:820}}>
    <div style={{background:"#fff",border:"1px solid #e8e1d4",borderRadius:14,padding:18,marginBottom:14}}>
      <h2>Mon profil public de Coach</h2>
      <p>Vous choisissez exactement les informations présentées aux visiteurs. Votre profil ne sera visible qu'après votre consentement et la validation de la direction.</p>
      {profile?.approved_at&&profile?.is_published&&profile?.public_consent?<p style={{color:"#28613f"}}>Votre profil est actuellement public.</p>:profile?.public_consent?<p style={{color:"#8b6a2b"}}>Votre profil attend la validation de la direction.</p>:<p>Votre profil est privé.</p>}
      <form onSubmit={save} style={{display:"grid",gap:12}}>
        <label style={label}>Nom affiché<input required maxLength={100} value={form.display_name} onChange={e=>setForm({...form,display_name:e.target.value})} style={input}/></label>
        <label style={label}>Spécialité / titre<input maxLength={160} value={form.headline} onChange={e=>setForm({...form,headline:e.target.value})} placeholder="Ex. : Coach en vente et e-commerce" style={input}/></label>
        <label style={label}>Présentation<textarea rows={5} maxLength={1800} value={form.bio} onChange={e=>setForm({...form,bio:e.target.value})} placeholder="Présentez votre expérience, votre méthode et ce que vous enseignez…" style={input}/></label>
        <label style={label}>Lien HTTPS de votre photo<input type="url" value={form.avatar_url} onChange={e=>setForm({...form,avatar_url:e.target.value})} placeholder="https://…" style={input}/></label>
        <label style={label}>Lien de contact public (WhatsApp, site ou formulaire HTTPS)<input type="url" value={form.contact_url} onChange={e=>setForm({...form,contact_url:e.target.value})} placeholder="https://wa.me/…" style={input}/></label>
        <label style={label}>Compétences (séparées par des virgules)<input value={form.specialties} onChange={e=>setForm({...form,specialties:e.target.value})} placeholder="Vente, entrepreneuriat, marketing…" style={input}/></label>
        <label style={{display:"flex",gap:10,alignItems:"flex-start",fontSize:13,lineHeight:1.5}}>
          <input type="checkbox" checked={form.public_consent} onChange={e=>setForm({...form,public_consent:e.target.checked})}/>
          J'autorise TANNAYT à publier les informations ci-dessus sur mon profil public après validation de la direction.
        </label>
        <button disabled={busy} style={button}>{busy?"Enregistrement…":"Enregistrer mon profil"}</button>
      </form>
      {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}{notice&&<p role="status">{notice}</p>}
      <small style={{color:"#718096"}}>Vous pouvez retirer votre consentement à tout moment. Les prospects, contacts, documents et données privées de votre espace ne sont jamais publiés ici.</small>
    </div>
  </section>;
}
const input={width:"100%",padding:11,border:"1px solid #d8d1c4",borderRadius:8,boxSizing:"border-box",marginTop:5};
const label={display:"grid",gap:3,fontSize:12,fontWeight:700};
const button={border:0,borderRadius:9,padding:"12px 16px",background:"#10243f",color:"#fff",fontWeight:700};
