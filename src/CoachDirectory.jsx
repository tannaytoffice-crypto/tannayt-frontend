import React, { useEffect, useState } from "react";

export default function CoachDirectory({supabase}) {
  const [coaches,setCoaches]=useState([]),[selected,setSelected]=useState(null);
  useEffect(()=>{if(!supabase)return;supabase.from("coach_public_profiles")
    .select("id,display_name,headline,bio,avatar_url,contact_url,specialties")
    .eq("public_consent",true).eq("is_published",true).not("approved_at","is",null)
    .order("display_name").then(({data,error})=>{if(!error)setCoaches(data||[]);});},[supabase]);
  if(!coaches.length)return null;
  return <section style={{padding:"10px 0 45px"}}>
    <div className="eyebrow">NOTRE RÉSEAU DE COACHS</div>
    <h2 style={{font:"800 clamp(24px,3vw,34px) Manrope",color:"#10243f",margin:"12px 0 20px"}}>Des compétences, des parcours et des expertises.</h2>
    <div style={{display:"flex",gap:16,flexWrap:"wrap",alignItems:"flex-start"}}>
      {coaches.map(c=><button key={c.id} type="button" onClick={()=>setSelected(selected?.id===c.id?null:c)}
        style={{width:92,border:0,background:"transparent",padding:4,color:"#10243f",textAlign:"center"}}>
        {c.avatar_url?<img src={c.avatar_url} alt="" loading="lazy" style={{width:66,height:66,borderRadius:"50%",objectFit:"cover",border:"2px solid #c9a45c"}}/>:
          <span style={{width:66,height:66,borderRadius:"50%",display:"grid",placeItems:"center",margin:"0 auto",background:"#10243f",color:"#e4c27b",fontSize:24,fontWeight:800}}>{(c.display_name||"C").slice(0,1).toUpperCase()}</span>}
        <b style={{display:"block",fontSize:11,marginTop:7}}>{c.display_name}</b>
        <small style={{display:"block",fontSize:9,color:"#75839a",marginTop:3}}>{c.headline||"Coach TANNAYT"}</small>
      </button>)}
    </div>
    {selected&&<article style={{marginTop:18,padding:20,background:"#fffdf8",border:"1px solid #e8e1d4",borderRadius:12,maxWidth:760}}>
      <div style={{display:"flex",gap:15,alignItems:"center"}}>{selected.avatar_url&&<img src={selected.avatar_url} alt="" style={{width:74,height:74,borderRadius:"50%",objectFit:"cover"}}/>}<div><h3 style={{margin:"0 0 5px"}}>{selected.display_name}</h3><p style={{margin:0,color:"#9b793b"}}>{selected.headline}</p></div></div>
      <p style={{lineHeight:1.8,color:"#66758a"}}>{selected.bio}</p>
      {!!selected.specialties?.length&&<p style={{fontSize:12,color:"#10243f"}}>Spécialités : {selected.specialties.join(" · ")}</p>}
      {selected.contact_url&&<p><a href={selected.contact_url} target="_blank" rel="noreferrer" style={{color:"#9b793b",fontWeight:700}}>Contacter ce Coach</a></p>}
    </article>}
  </section>;
}
