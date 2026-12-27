import React, { useEffect, useMemo, useState } from "react";
import PWAInstallPrompt from "./PWAInstallPrompt.jsx";

export default function Storefront({supabase,slug}) {
  const [store,setStore]=useState(null),[products,setProducts]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[cart,setCart]=useState({}),[buyer,setBuyer]=useState({name:"",phone:"",email:"",address:"",note:""}),[sending,setSending]=useState(false),[success,setSuccess]=useState("");
  const currency=store?.currency||"GNF";
  const money=n=>new Intl.NumberFormat("fr-FR").format(Number(n||0))+" "+currency;
  useEffect(()=>{(async()=>{setLoading(true);const {data:s,error:se}=await supabase.from("coach_stores").select("id,slug,store_name,description,logo_url,whatsapp_phone,currency").eq("slug",slug).eq("is_published",true).maybeSingle();if(se||!s){setError("Cette boutique n'existe pas ou n'est pas disponible.");setLoading(false);return;}setStore(s);const {data:p,error:pe}=await supabase.from("coach_store_products").select("id,title,description,price,image_url,product_type,stock_quantity").eq("store_id",s.id).eq("is_published",true).order("created_at",{ascending:false});if(pe)setError(pe.message);setProducts(p||[]);setLoading(false);})();},[slug]);
  const count=Object.values(cart).reduce((a,b)=>a+b,0);
  const total=useMemo(()=>products.reduce((sum,p)=>sum+(cart[p.id]||0)*Number(p.price||0),0),[products,cart]);
  function setQty(p,qty){setCart(old=>{const next={...old};if(qty<=0)delete next[p.id];else next[p.id]=Math.min(50,qty);return next;});}
  async function order(e){e.preventDefault();setSending(true);setError("");const items=Object.entries(cart).map(([product_id,quantity])=>({product_id,quantity}));const {data,error:e1}=await supabase.rpc("create_coach_store_order",{p_slug:slug,p_buyer_name:buyer.name,p_buyer_phone:buyer.phone,p_buyer_email:buyer.email||null,p_delivery_address:buyer.address||null,p_note:buyer.note||null,p_items:items});setSending(false);if(e1){setError(e1.message);return;}setSuccess("Votre demande de commande a bien été envoyée. Référence : "+data);setCart({});setBuyer({name:"",phone:"",email:"",address:"",note:""});}
  if(loading)return <main style={{maxWidth:900,margin:"40px auto",padding:20,color:"#10243f"}}>Chargement de la boutique…</main>;
  if(error&&!store)return <main style={{maxWidth:700,margin:"60px auto",padding:24,textAlign:"center",color:"#10243f"}}><h1>Boutique indisponible</h1><p>{error}</p><a href="/">Visiter TANNAYT</a></main>;
  return <><PWAInstallPrompt/><main style={{minHeight:"100vh",background:"#fbfaf7",color:"#10243f",padding:"24px 16px 60px"}}>
    <div style={{maxWidth:1050,margin:"0 auto"}}>
      <header style={{background:"linear-gradient(120deg,#10243f,#1b3a5d)",color:"#fff",padding:"32px 24px",borderRadius:16,border:"1px solid #c9a45c",marginBottom:26}}>
        <div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}>{store.logo_url&&<img src={store.logo_url} alt="" style={{width:72,height:72,objectFit:"cover",borderRadius:12,background:"#fff"}}/>}<div><small style={{letterSpacing:2,color:"#d8b66d"}}>BOUTIQUE INDÉPENDANTE</small><h1 style={{margin:"7px 0",fontSize:32}}>{store.store_name}</h1></div></div>
        {store.description&&<p style={{lineHeight:1.7,color:"#e5eaf0",maxWidth:720}}>{store.description}</p>}
      </header>
      <div style={{display:"grid",gridTemplateColumns:"minmax(0,1.5fr) minmax(280px,.8fr)",gap:20,alignItems:"start"}}>
        <section><h2>Catalogue</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:14}}>
          {products.map(p=><article key={p.id} style={{background:"#fff",border:"1px solid #e8e1d4",borderRadius:12,overflow:"hidden"}}>{p.image_url?<img src={p.image_url} alt={p.title} style={{width:"100%",height:155,objectFit:"cover"}}/>:<div style={{height:100,background:"#f1eadb",display:"grid",placeItems:"center",color:"#9b793b"}}>TANNAYT</div>}<div style={{padding:14}}><small style={{color:"#9b793b"}}>{p.product_type==="training"?"FORMATION":p.product_type==="service"?"SERVICE":"PRODUIT"}</small><h3 style={{margin:"7px 0"}}>{p.title}</h3><p style={{fontSize:13,lineHeight:1.6,color:"#66758a"}}>{p.description}</p><b>{money(p.price)}</b><div style={{display:"flex",gap:8,alignItems:"center",marginTop:12}}><button type="button" onClick={()=>setQty(p,(cart[p.id]||0)-1)} style={buttonSecondary}>−</button><span>{cart[p.id]||0}</span><button type="button" onClick={()=>setQty(p,(cart[p.id]||0)+1)} style={buttonPrimary}>Ajouter</button></div></div></article>)}
        </div>{!products.length&&<p>Aucun article disponible actuellement.</p>}</section>
        <aside style={{background:"#fff",border:"1px solid #e8e1d4",borderRadius:12,padding:16,position:"sticky",top:12}}><h2 style={{marginTop:0}}>Votre commande</h2>{Object.entries(cart).map(([id,q])=>{const p=products.find(x=>x.id===id);return p?<p key={id} style={{fontSize:13}}>{q} × {p.title} <b style={{float:"right"}}>{money(q*p.price)}</b></p>:null;})}<p style={{borderTop:"1px solid #eee",paddingTop:12,fontWeight:800}}>Total estimé <span style={{float:"right"}}>{money(total)}</span></p>
          {success?<p role="status" style={{color:"#28613f",lineHeight:1.6}}>{success}</p>:<form onSubmit={order} style={{display:"grid",gap:9}}><label style={labelStyle}>Nom complet<input required value={buyer.name} onChange={e=>setBuyer({...buyer,name:e.target.value})} style={inputStyle}/></label><label style={labelStyle}>Téléphone<input required type="tel" value={buyer.phone} onChange={e=>setBuyer({...buyer,phone:e.target.value})} style={inputStyle}/></label><label style={labelStyle}>E-mail (facultatif)<input type="email" value={buyer.email} onChange={e=>setBuyer({...buyer,email:e.target.value})} style={inputStyle}/></label><label style={labelStyle}>Adresse de livraison<input value={buyer.address} onChange={e=>setBuyer({...buyer,address:e.target.value})} style={inputStyle}/></label><label style={labelStyle}>Note<textarea rows="2" value={buyer.note} onChange={e=>setBuyer({...buyer,note:e.target.value})} style={inputStyle}/></label><button disabled={sending||count===0} style={{...buttonPrimary,width:"100%",padding:12}}>{sending?"Envoi…":"Envoyer la commande"}</button></form>}
          {error&&<p role="alert" style={{color:"#a33",fontSize:12}}>{error}</p>}
          {store.whatsapp_phone&&<p style={{fontSize:12,color:"#66758a"}}>Contact vendeur : {store.whatsapp_phone}</p>}
          <small style={{display:"block",marginTop:10,color:"#89939d",lineHeight:1.5}}>La commande est une demande à confirmer par le vendeur. Aucun paiement en ligne n'est effectué sur cette page.</small>
        </aside>
      </div>
      <footer style={{marginTop:35,textAlign:"center",fontSize:12,color:"#7b8793"}}>Boutique propulsée par TANNAYT · <a href="/" style={{color:"#9b793b"}}>En savoir plus</a></footer>
    </div>
  </main></>;
}
const buttonPrimary={border:0,borderRadius:8,background:"#10243f",color:"#fff",padding:"8px 12px",fontWeight:700};
const buttonSecondary={border:"1px solid #d8d1c4",borderRadius:8,background:"#fff",color:"#10243f",padding:"6px 10px"};
const labelStyle={display:"grid",gap:4,fontSize:12,fontWeight:700};
const inputStyle={width:"100%",boxSizing:"border-box",padding:9,border:"1px solid #ddd",borderRadius:7};
