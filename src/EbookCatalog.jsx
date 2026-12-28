import React,{useEffect,useState} from "react";

const money=n=>new Intl.NumberFormat("fr-FR").format(Number(n||0))+" GNF";

export default function EbookCatalog({supabase,onNavigate}) {
  const [books,setBooks]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[selected,setSelected]=useState(null);
  async function load(){
    setLoading(true);setError("");
    const {data,error}=await supabase.from("digital_books")
      .select("id,slug,title,subtitle,collection,description,audience,learning_outcomes,table_of_contents,manuscript,word_count,price,promotional_price,cover_url,featured,display_order")
      .eq("status","published").order("display_order",{ascending:true}).order("created_at",{ascending:false});
    if(error)setError("Le catalogue d'e-books n'a pas pu être chargé : "+error.message);
    setBooks(data||[]);setLoading(false);
  }
  useEffect(()=>{load();},[supabase]);
  return <section className="section catalog-page">
    <div className="eyebrow">BIBLIOTHÈQUE TANNAYT</div>
    <h1 className="page-title">Nos e-books</h1>
    <p className="page-subtitle">Des guides pratiques pour entreprendre, mieux gérer son activité et développer ses compétences.</p>
    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:24}}>
      <button className="outline-btn compact" onClick={()=>onNavigate?.("services")}>Services d'automatisation</button>
      <button className="outline-btn compact" onClick={()=>onNavigate?.("formations")}>Formations</button>
    </div>
    {error&&<p role="alert" style={{color:"#a33"}}>{error}</p>}
    {loading?<p>Chargement des e-books…</p>:books.length?<div className="cards-grid">
      {books.map(book=><article className="offer-card" key={book.id}>
        {book.cover_url?<img className="offer-image" src={book.cover_url} alt={"Couverture : "+book.title}/>:<div className="offer-image placeholder">TANNAYT · E-BOOK</div>}
        <div className="offer-content">
          <div className="offer-meta"><span>{book.collection||"E-book TANNAYT"}</span>{book.featured&&<span className="featured">À découvrir</span>}</div>
          <h3>{book.title}</h3><small style={{display:"block",color:"#9b793b",fontWeight:700,marginBottom:7}}>Auteur : le PDG de TANNAYT</small>{book.subtitle&&<b style={{fontSize:12,color:"#66758a"}}>{book.subtitle}</b>}
          <p>{book.description||"Un guide pratique pour passer à l'action."}</p>
          {book.audience&&<small style={{display:"block",color:"#718096",margin:"8px 0"}}>Public : {book.audience}</small>}
          <div className="offer-bottom"><div>{book.promotional_price!=null?<><del>{money(book.price)}</del><b>{money(book.promotional_price)}</b></>:<b>{Number(book.price)>0?money(book.price):"Gratuit"}</b>}</div><button className="round-arrow" onClick={()=>setSelected(book)} aria-label={"Voir "+book.title}>→</button></div>
        </div>
      </article>)}
    </div>:<div className="empty-state"><div className="empty-icon">↗</div><h3>Les e-books arrivent progressivement</h3><p>Les livres seront visibles ici après finalisation et publication par la direction TANNAYT.</p></div>}
    {selected&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setSelected(null)}><article className="modal" style={{width:"min(100%,760px)"}}>
      <button className="modal-close" onClick={()=>setSelected(null)}>×</button><div className="modal-kicker">E-BOOK TANNAYT</div><h2>{selected.title}</h2><p style={{fontSize:11,fontWeight:700,color:"#9b793b"}}>Auteur : le PDG de TANNAYT</p>{selected.subtitle&&<p className="muted">{selected.subtitle}</p>}
      <p style={{whiteSpace:"pre-wrap",lineHeight:1.8,color:"#526176"}}>{selected.description}</p>
      {!!selected.learning_outcomes?.length&&<><h3>Ce que vous allez apprendre</h3><ul>{selected.learning_outcomes.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
      {!!selected.table_of_contents?.length&&<><h3>Sommaire</h3><ol>{selected.table_of_contents.map((x,i)=><li key={i}>{typeof x==="string"?x:(x.title||JSON.stringify(x))}</li>)}</ol></>}
      {selected.manuscript?.trim()?<div style={{borderTop:"1px solid #e7e1d5",marginTop:18,paddingTop:18}}><h3>Lecture</h3><div style={{whiteSpace:"pre-wrap",lineHeight:1.85,color:"#34465d",maxHeight:"52vh",overflowY:"auto"}}>{selected.manuscript}</div></div>:<p className="muted">Le texte intégral de cet e-book n'est pas encore disponible.</p>}
      <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap",marginTop:20}}><b>{selected.promotional_price!=null?money(selected.promotional_price):Number(selected.price)>0?money(selected.price):"Gratuit"}</b><button className="outline-btn compact" onClick={()=>setSelected(null)}>Fermer la lecture</button></div>
    </article></div>}
  </section>;
}
