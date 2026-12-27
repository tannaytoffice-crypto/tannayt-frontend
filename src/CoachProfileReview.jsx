import React, { useEffect, useState } from "react";

export default function CoachProfileReview({ supabase, user, toast }) {
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState("");
  const [error,setError]=useState("");
  useEffect(()=>{load();},[]);
  async function load(){
    setLoading(true);setError("");
    const {data,error}=await supabase.from("coach_public_profiles")
      .select("id,workspace_id,user_id,display_name,headline,bio,avatar_url,contact_url,specialties,submitted_at,is_published,approved_at")
      .eq("public_consent",true).order("submitted_at",{ascending:false});
    if(error)setError(error.message);
    setRows(data||[]);setLoading(false);
  }
  async function approve(row){
    setBusy(row.id);setError("");
    const {error}=await supabase.from("coach_public_profiles").update({
      is_published:true,approved_at:new Date().toISOString(),approved_by:user.id
    }).eq("id",row.id).eq("public_consent",true);
    setBusy("");
    if(error){setError(error.message);return;}
    toast("Profil Coach validé et publié.");await load();
  }
  async function unpublish(row){
    setBusy(row.id);setError("");
    const {error}=await supabase.from("coach_public_profiles").update({is_published:false,approved_at:null,approved_by:null}).eq("id",row.id);
    setBusy("");
    if(error){setError(error.message);return;}
    toast("Profil retiré de la publication.");await load();
  }
  return <section className="panel">
    <div className="panel-heading"><h2>Profils publics des Coachs</h2><button className="small-action" onClick={load}>Actualiser</button></div>
    <p className="muted">Seuls les Coachs ayant donné leur accord apparaissent ici. La validation ne donne aucun accès à leurs prospects ni à leurs données privées.</p>
    {loading?<p>Chargement…</p>:rows.length?rows.map(row=><article key={row.id} style={{display:"flex",gap:14,padding:"15px 0",borderBottom:"1px solid #eee8dc",alignItems:"flex-start"}}>
      {row.avatar_url?<img src={row.avatar_url} alt="" style={{width:64,height:64,objectFit:"cover",borderRadius:"50%"}}/>:<div style={{width:64,height:64,borderRadius:"50%",background:"#f3ecdd",display:"grid",placeItems:"center"}}>T</div>}
      <div style={{flex:1,minWidth:0}}><b>{row.display_name}</b><div className="muted">{row.headline||"Coach TANNAYT"} · {row.specialties?.join(", ")}</div><p className="muted">{row.bio}</p>{row.contact_url&&<a href={row.contact_url} target="_blank" rel="noreferrer">Lien de contact public</a>}
        <span className="status-pill">{row.is_published&&row.approved_at?"Publié":"À valider"}</span>
        <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}>
          {!(row.is_published&&row.approved_at)&&<button className="small-action" disabled={busy===row.id} onClick={()=>approve(row)}>{busy===row.id?"Validation…":"Valider et publier"}</button>}
          {row.is_published&&<button className="outline-btn compact" disabled={busy===row.id} onClick={()=>unpublish(row)}>Retirer</button>}
        </div>
      </div>
    </article>):<p className="muted">Aucun Coach n'a encore soumis de profil public avec son consentement.</p>}
    {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}
  </section>;
}
