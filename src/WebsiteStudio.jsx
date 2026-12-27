import React, { useState } from "react";
import { ArrowRight, Eye, ShoppingBag, BriefcaseBusiness, UserRound, CheckCircle2 } from "lucide-react";

const demos = [
  {id:"business",tag:"MODÈLE 01 · ENTREPRISE",name:"NOVA BÂTIMENT",type:"Site vitrine professionnel",desc:"Un site élégant pour une entreprise de construction, de services ou un commerce.",accent:"#d8ad55",bg:"#101e34",features:["Présentation de l'entreprise","Services et réalisations","Galerie photos","Contact et WhatsApp"],icon:BriefcaseBusiness},
  {id:"shop",tag:"MODÈLE 02 · COMMERCE",name:"MAISON KALO",type:"Boutique en ligne",desc:"Une vitrine de vente pour présenter les produits, recevoir les commandes et contacter le vendeur.",accent:"#d5a16d",bg:"#292018",features:["Catalogue de produits","Fiches produits et prix","Panier de démonstration","Commande et contact"],icon:ShoppingBag},
  {id:"personal",tag:"MODÈLE 03 · PROFIL",name:"AMINA TRAORÉ",type:"Site personnel professionnel",desc:"Un portfolio pour présenter un parcours, des compétences, des réalisations ou des services.",accent:"#9fb5a0",bg:"#172b27",features:["Présentation et biographie","Compétences et portfolio","Services proposés","Prise de contact"],icon:UserRound}
];

export default function WebsiteStudio({onRequest}) {
 const [preview,setPreview]=useState(null);
 const [choice,setChoice]=useState("template");
 const request=(demo,mode)=>onRequest({title:mode==="custom"?"Demande de site web entièrement personnalisé":(mode==="customize"?"Personnalisation du modèle "+demo.name:"Achat du modèle "+demo.name),description:demo?("Modèle choisi : "+demo.name+". Type : "+demo.type+". Le client souhaite "+(mode==="customize"?"personnaliser ce modèle après achat.":"obtenir des informations sur ce modèle.")):"Le client souhaite un site web entièrement personnalisé selon ses besoins."});
 const active=preview||demos[0];
 return <section className="section catalog-page">
  <div className="eyebrow">TANNAYT · STUDIO WEB</div>
  <h1 className="page-title">Votre site web commence ici.</h1>
  <p className="page-subtitle">Choisissez un modèle prêt à personnaliser, découvrez sa démonstration ou demandez un site conçu spécialement pour votre activité.</p>
  <div className="panel" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:16,alignItems:"center"}}>
   <div><b style={{color:"#f2c45a"}}>Deux façons de démarrer</b><p className="muted">Acheter un modèle puis adapter les textes, les couleurs, les images et les coordonnées à votre marque ; ou demander une création entièrement sur mesure.</p></div>
   <button className="solid-btn" onClick={()=>request(null,"custom")}>Demander un site personnalisé <ArrowRight size={17}/></button>
  </div>
  <div className="cards-grid" style={{marginTop:28}}>
   {demos.map(d=>{const Icon=d.icon;return <article className="offer-card" key={d.id}>
    <div style={{height:185,background:d.bg,color:"white",padding:22,display:"flex",flexDirection:"column",justifyContent:"space-between",borderBottom:"3px solid "+d.accent}}>
     <div style={{fontSize:10,letterSpacing:2,color:d.accent}}>{d.tag}</div><div><div style={{fontSize:26,fontWeight:800,color:"white",fontFamily:"Georgia"}}>{d.name}</div><div style={{fontSize:11,color:"#e4e8ed",marginTop:5}}>{d.type}</div></div><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{fontSize:10,color:"#d8dce4"}}>APERÇU DÉMO</span><Icon color={d.accent} size={27}/></div>
    </div>
    <div className="offer-content"><h3>{d.name}</h3><p>{d.desc}</p><ul style={{paddingLeft:18,color:"#cdd5ea",fontSize:12,lineHeight:1.9}}>{d.features.map(x=><li key={x}>{x}</li>)}</ul>
     <div style={{display:"grid",gap:8}}><button className="outline-btn" onClick={()=>setPreview(d)}><Eye size={16}/> Voir la démonstration</button><button className="solid-btn" onClick={()=>request(d,"customize")}>Personnaliser ce modèle <ArrowRight size={16}/></button></div>
    </div>
   </article>})}
  </div>
  <div className="dark-band" style={{marginTop:36,borderRadius:12,display:"block"}}>
   <div className="eyebrow light">CRÉATION SUR MESURE</div><h2>Vous avez une idée différente ?</h2><p>Décrivez votre activité et les fonctionnalités souhaitées. TANNAYT étudiera votre demande et vous proposera un devis avant le démarrage.</p><button className="light-btn" style={{marginTop:18}} onClick={()=>request(null,"custom")}>Présenter mon projet <ArrowRight size={17}/></button>
  </div>
  {preview&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setPreview(null)}><div className="modal" style={{width:"min(100%,720px)"}}><button className="modal-close" onClick={()=>setPreview(null)}>✕</button><div className="modal-kicker">DÉMONSTRATION INTERACTIVE · EXEMPLE FICTIF</div><div style={{background:active.bg,color:"white",padding:"34px 24px",borderRadius:10,borderBottom:"4px solid "+active.accent}}><div style={{color:active.accent,fontSize:11,letterSpacing:2}}> {active.tag} </div><h2 style={{color:"white",fontSize:34,marginTop:22}}>{active.name}</h2><p style={{color:"#e3e8ef"}}>{active.desc}</p><div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:25}}>{active.features.map(f=><span key={f} style={{border:"1px solid "+active.accent,padding:"8px 11px",borderRadius:20,fontSize:11,color:"white"}}>{f}</span>)}</div></div><p className="muted">Ceci est une maquette de présentation avec contenu fictif. Les textes, images, couleurs, pages et fonctions seront adaptés au client.</p><button className="solid-btn full" onClick={()=>{setPreview(null);request(active,"customize")}}>Je veux ce modèle personnalisé <ArrowRight size={16}/></button></div></div>}
 </section>;
}
