import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowRight, Bot, BriefcaseBusiness, Check, ChevronDown, CircleHelp, ClipboardList,
  GraduationCap, LayoutDashboard, LogIn, LogOut, Menu, MessageCircle, Plus,
  Send, Settings, ShieldCheck, Sparkles, X, Zap
} from "lucide-react";
import "./style.css";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const money = (n) => n == null ? "Sur devis" : new Intl.NumberFormat("fr-FR").format(Number(n)) + " GNF";
const statusLabel = (s) => ({ published:"Publié", active:"Actif", draft:"Brouillon", pending:"En attente", in_progress:"En cours", completed:"Terminé", cancelled:"Annulé", new:"Nouveau", accepted:"Accepté", rejected:"Refusé" }[s] || s || "—");

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [services, setServices] = useState([]);
  const [formations, setFormations] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [requests, setRequests] = useState([]);
  const [projects, setProjects] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [page, setPage] = useState("home");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const isPdg = profile?.role === "pdg";

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    loadPublic();
  }, []);

  useEffect(() => {
    if (session?.user) loadPrivate(session.user);
    else { setProfile(null); setRequests([]); setProjects([]); setNotifications([]); }
  }, [session]);

  async function loadPublic() {
    if (!supabase) return;
    const [s, f, w] = await Promise.all([
      supabase.from("services").select("*").in("status", ["published","active"]).order("display_order", { ascending: true }),
      supabase.from("formations").select("*").in("status", ["published","active"]).order("title"),
      supabase.from("workflows").select("*").in("status", ["published","active"]).order("display_order", { ascending: true })
    ]);
    if (!s.error) setServices(s.data || []);
    if (!f.error) setFormations(f.data || []);
    if (!w.error) setWorkflows(w.data || []);
  }

  

  async function signOut() { await supabase.auth.signOut(); setPage("home"); }
  async function loadPrivate(user) {
    const p = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (!p.error) setProfile(p.data);
    let requestsQuery = supabase.from("client_requests").select("*").order("created_at", { ascending: false });
    if (p.data?.role !== "pdg") requestsQuery = requestsQuery.eq("user_id", user.id);
    const [r, pr, n] = await Promise.all([
      requestsQuery,
      supabase.from("client_projects").select("*, client_requests(title)").order("created_at", { ascending: false }),
      supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(8)
    ]);
    if (!r.error) setRequests(r.data || []);
    if (!pr.error) setProjects(pr.data || []);
    if (!n.error) setNotifications(n.data || []);
  }

  function toast(msg) { setNotice(msg); window.setTimeout(() => setNotice(""), 4200); }

  const nav = [["home","Accueil"],["services","Services"],["formations","Formations"],["workflows","Solutions"],["pdg","Le PDG"]
  ];

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => setPage("home")} aria-label="Accueil TANNAYT">
        <span className="brand-mark">T</span><span><b>TANNAYT</b><small>INTELLIGENCE EN ACTION</small></span>
      </button>
      <nav className="desktop-nav">{nav.map(([id,label]) => <button key={id} className={page===id?"active":""} onClick={()=>setPage(id)}>{label}</button>)}</nav>
      <div className="top-actions">
        {session ? <>
          <button className="icon-btn" title="Espace personnel" onClick={()=>setPage(isPdg?"admin":"account")}><LayoutDashboard size={18}/></button>
          <span className="user-name">{profile?.full_name || session.user.email}</span>
          <button className="outline-btn compact" onClick={signOut}><LogOut size={16}/> <span>Sortir</span></button>
        </> : <button className="solid-btn compact" onClick={()=>setAuthOpen(true)}><LogIn size={16}/> Connexion</button>}
        <button className="menu-btn" onClick={()=>setMobileMenu(!mobileMenu)}><Menu/></button>
      </div>
    </header>
    {mobileMenu && <div className="mobile-nav">{nav.map(([id,label])=><button key={id} onClick={()=>{setPage(id);setMobileMenu(false)}}>{label}</button>)}{session&&<button onClick={()=>{setPage(isPdg?"admin":"account");setMobileMenu(false)}}>Mon espace</button>}</div>}

    {!supabase && <div className="setup-banner"><b>Configuration requise :</b> renseigne VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans le fichier .env.local.</div>}

    <main>
      {page==="home" && <Home services={services} formations={formations} onNavigate={setPage} onRequest={(s)=>{setSelectedService(s);setRequestOpen(true)}}/>}
      {page==="services" && <Catalog title="Nos services" subtitle="Des solutions concrètes pour structurer, développer et automatiser votre activité." items={services} kind="service" onRequest={(s)=>{setSelectedService(s);setRequestOpen(true)}}/>}
      {page==="formations" && <Catalog title="Formations pratiques" subtitle="Développez vos compétences et passez de la connaissance à l'action." items={formations} kind="formation" onRequest={(s)=>{setSelectedService(s);setRequestOpen(true)}}/>}
      {page==="workflows" && <Catalog title="Solutions & automatisations" subtitle="Des outils et processus adaptés à vos opérations." items={workflows} kind="workflow" onRequest={(s)=>{setSelectedService(s);setRequestOpen(true)}}/>}
      {page==="account" && session && <ClientArea requests={requests} projects={projects} notifications={notifications} user={session.user} onRefresh={()=>loadPrivate(session.user)} onRequest={()=>{setSelectedService(null);setRequestOpen(true)}}/>}
      {page==="pdg" && <PdgPresentation onRequest={()=>{setSelectedService(null);setRequestOpen(true)}}/>}
      {page==="admin" && session && isPdg && <AdminArea services={services} formations={formations} requests={requests} projects={projects} onRefresh={async()=>{await loadPublic();await loadPrivate(session.user)}} toast={toast}/>}
      {page==="admin" && session && !isPdg && <section className="section"><h2>Accès réservé</h2><p>Cette zone est réservée au compte PDG.</p></section>}
      {page==="account" && !session && <EmptyState title="Connectez-vous à votre espace" text="Votre espace client vous permet de suivre vos demandes et vos projets." action={()=>setAuthOpen(true)}/>}
    </main>

    <footer><div className="footer-brand"><span className="brand-mark">T</span><b>TANNAYT</b></div><p>Agence d’automatisation et d’intelligence artificielle.</p><div className="footer-bottom"><span>© {new Date().getFullYear()} TANNAYT. Tous droits réservés.</span><span>Guinée · Afrique de l’Ouest</span></div></footer>

    {authOpen && <AuthModal close={()=>setAuthOpen(false)} onDone={()=>{setAuthOpen(false);setPage("account")}} toast={toast}/>}
    {requestOpen && <RequestModal close={()=>setRequestOpen(false)} selected={selectedService} user={session?.user} onLogin={()=>{setRequestOpen(false);setAuthOpen(true)}} toast={toast}/>}
    {notice && <div className="toast"><Check size={17}/>{notice}</div>}
  </div>;
}

function Home({services, formations, onNavigate, onRequest}) {
  return <>
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span/> AGENCE · AUTOMATISATION · IA</div>
        <h1>Transformez vos idées en <em>résultats.</em></h1>
        <p className="hero-lead">TANNAYT accompagne les entrepreneurs et les organisations dans leur développement grâce à la stratégie, la formation, l’intelligence artificielle et l’automatisation.</p>
        <div className="hero-actions"><button className="solid-btn" onClick={()=>onNavigate("services")}>Découvrir nos services <ArrowRight size={18}/></button><button className="text-btn" onClick={()=>onRequest(null)}>Parler de mon projet <MessageCircle size={18}/></button></div>
        <div className="hero-proof"><span><ShieldCheck size={16}/> Approche pratique</span><span><Zap size={16}/> Solutions adaptées</span><span><BriefcaseBusiness size={16}/> Vision entrepreneuriale</span></div>
      </div>
      <div className="hero-art"><div className="orbit orbit-one"></div><div className="orbit orbit-two"></div><div className="hero-core"><span className="core-symbol">T</span><b>THINK</b><small>BUILD · AUTOMATE · GROW</small></div><div className="floating-card card-a"><Sparkles size={18}/><span><b>Intelligence</b><small>Décisions plus claires</small></span></div><div className="floating-card card-b"><Bot size={18}/><span><b>Automatisation</b><small>Moins de tâches répétitives</small></span></div></div>
    </section>
    <section className="trust-strip"><div><b>01</b><span>Comprendre<br/>votre besoin</span></div><div><b>02</b><span>Concevoir<br/>la solution</span></div><div><b>03</b><span>Déployer<br/>et accompagner</span></div></section>
    <section className="section"><div className="section-heading"><div><div className="eyebrow">CE QUE NOUS FAISONS</div><h2>Des compétences au service de votre croissance.</h2></div><button className="text-btn" onClick={()=>onNavigate("services")}>Tous les services <ArrowRight size={17}/></button></div>
      <div className="feature-grid"><Feature icon={<Bot/>} n="01" title="Intelligence artificielle" text="Comprendre et intégrer l’IA dans les activités quotidiennes et les processus métier."/><Feature icon={<Zap/>} n="02" title="Automatisation" text="Simplifier les opérations, réduire les tâches répétitives et fiabiliser les workflows."/><Feature icon={<GraduationCap/>} n="03" title="Formation & stratégie" text="Renforcer les compétences en entrepreneuriat, vente, e-commerce et outils numériques."/></div>
    </section>
    <section className="dark-band"><div><div className="eyebrow light">UNE APPROCHE CONCRÈTE</div><h2>La technologie doit servir votre ambition. Pas la compliquer.</h2><p>Nous partons de vos objectifs, de vos moyens et de vos réalités opérationnelles pour construire des solutions utiles.</p></div><button className="light-btn" onClick={()=>onRequest(null)}>Présenter mon besoin <ArrowRight size={18}/></button></section>
    <section className="section"><div className="section-heading"><div><div className="eyebrow">SÉLECTION</div><h2>Nos offres disponibles</h2></div><button className="text-btn" onClick={()=>onNavigate("services")}>Explorer <ArrowRight size={17}/></button></div>
      {services.length ? <div className="cards-grid">{services.slice(0,3).map(x=><OfferCard key={x.id} item={x} onClick={()=>onRequest(x)}/>)}</div> : <div className="empty-inline">Nos offres seront affichées ici dès leur publication.</div>}
      {formations.length>0 && <div className="mini-link" onClick={()=>onNavigate("formations")}>Voir les formations <ArrowRight size={16}/></div>}
    </section>
  </>;
}

function PdgPresentation({onRequest}) {
  return <section className="section pdg-page">
    <div className="eyebrow">TANNAYT · DIRECTION GÉNÉRALE</div>
    <div className="pdg-hero">
      <div className="pdg-intro">
        <div className="eyebrow">LE FONDATEUR · LE VISIONNAIRE</div>
        <h1>Une vision. Une méthode. <em>Une ambition.</em></h1>
        <p className="pdg-lead">
          À la tête de TANNAYT, le PDG porte une vision tournée vers
          l'innovation, l'entrepreneuriat, la transmission des compétences
          et la transformation numérique en Afrique.
        </p>
        <button className="solid-btn" onClick={onRequest}>
          Contacter la direction <ArrowRight size={18}/>
        </button>
      </div>
      <div className="pdg-photo-placeholder">
        <div className="pdg-photo-frame">
          <span>PHOTO DU PDG</span>
          <small>Emplacement réservé · Photo modifiable</small>
        </div>
      </div>
    </div>

    <div className="pdg-profile">
      <div className="eyebrow">PROFIL & COMPÉTENCES</div>
      <h2>Diriger, construire et transmettre.</h2>
      <div className="feature-grid">
        <Feature n="01" title="Leadership & vision" text="Définir une direction claire, organiser les priorités et conduire les projets vers des objectifs concrets."/>
        <Feature n="02" title="Entrepreneuriat" text="Identifier les opportunités, structurer les activités et transformer les idées en projets réalisables."/>
        <Feature n="03" title="Développement commercial" text="Comprendre les clients, maîtriser la vente et développer des stratégies de croissance."/>
        <Feature n="04" title="Intelligence artificielle" text="Explorer les usages de l'IA et concevoir des solutions utiles pour les entrepreneurs et les organisations."/>
        <Feature n="05" title="Automatisation & numérique" text="Penser des systèmes numériques pour simplifier les opérations et améliorer l'efficacité."/>
        <Feature n="06" title="Formation & transmission" text="Partager les méthodes, développer les compétences et encourager l'autonomie professionnelle."/>
      </div>
    </div>

    <div className="dark-band pdg-vision">
      <div>
        <div className="eyebrow light">SA VISION</div>
        <h2>Faire de l'innovation un levier de progrès accessible.</h2>
        <p>Construire des solutions adaptées aux réalités africaines, accompagner les talents et contribuer à l'émergence d'entreprises plus fortes et mieux organisées.</p>
      </div>
    </div>
  </section>;
}

function Feature({icon,n,title,text}) { return <article className="feature-card"><div className="feature-top">{icon}<span>{n}</span></div><h3>{title}</h3><p>{text}</p></article>; }

function Catalog({title,subtitle,items,kind,onRequest}) {
  return <section className="section catalog-page"><div className="eyebrow">TANNAYT · OFFRES</div><h1 className="page-title">{title}</h1><p className="page-subtitle">{subtitle}</p>
    {items.length ? <div className="cards-grid">{items.map(item=><OfferCard key={item.id} item={item} kind={kind} onClick={()=>onRequest(item)}/>)}</div> : <EmptyState title="Catalogue en préparation" text="Les offres seront visibles ici après leur publication par l’administration."/>}
  </section>;
}

function OfferCard({item,kind="service",onClick}) {
  const price = item.promotional_price ?? item.price ?? item.sale_price;
  const old = item.promotional_price != null ? item.price : null;
  return <article className="offer-card">
    {item.image_url ? <img className="offer-image" src={item.image_url} alt="" /> : <div className="offer-image placeholder"><Sparkles size={30}/></div>}
    <div className="offer-content"><div className="offer-meta"><span>{item.category || (kind==="formation"?"Formation":kind==="workflow"?"Solution":"Prestation")}</span>{item.featured&&<span className="featured">À découvrir</span>}</div>
      <h3>{item.title}</h3><p>{item.description || "Une solution conçue pour répondre à vos objectifs."}</p>
      <div className="offer-bottom"><div>{old!=null&&<del>{money(old)}</del>}<b>{money(price)}</b></div><button className="round-arrow" onClick={onClick}><ArrowRight size={18}/></button></div>
    </div>
  </article>;
}

function EmptyState({title,text,action}) { return <div className="empty-state"><div className="empty-icon"><CircleHelp/></div><h3>{title}</h3><p>{text}</p>{action&&<button className="solid-btn" onClick={action}>Continuer <ArrowRight size={17}/></button>}</div>; }

function AuthModal({close,onDone,toast}) {
  const [mode,setMode]=useState("login"), [name,setName]=useState(""), [email,setEmail]=useState(""), [phone,setPhone]=useState(""), [password,setPassword]=useState(""), [consent,setConsent]=useState(false), [terms,setTerms]=useState(false), [busy,setBusy]=useState(false);
  async function submit(e) {
    e.preventDefault(); if(!supabase) return toast("Supabase n’est pas encore configuré.");
    if(mode==="signup"&&!terms) return toast("Veuillez accepter les conditions générales.");
    setBusy(true);
    let result;
    if(mode==="login") result=await supabase.auth.signInWithPassword({email,password});
    else result=await supabase.auth.signUp({email,password,options:{data:{full_name:name,phone,communication_consent:consent,preferred_channel:"email",terms_accepted_at:new Date().toISOString(),terms_version:"1.0"}}});
    setBusy(false);
    if(result.error) return toast(result.error.message);
    if(mode==="signup") toast("Compte créé. Vérifiez votre e-mail si une confirmation est demandée.");
    onDone();
  }
  return <Modal close={close}><div className="modal-kicker">VOTRE ESPACE TANNAYT</div><h2>{mode==="login"?"Content de vous revoir.":"Créer votre compte"}</h2><p className="modal-desc">Accédez à vos demandes et au suivi de vos projets.</p>
    <form onSubmit={submit} className="form-stack">

      <Field label="Adresse e-mail" value={email} onChange={setEmail} type="email" required/><Field label="Mot de passe" value={password} onChange={setPassword} type="password" required/>
      {mode==="signup"&&<><label className="checkline"><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)}/> J’accepte les conditions générales d’utilisation.</label><label className="checkline"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> J’accepte de recevoir des informations et actualités TANNAYT. (Facultatif)</label></>}
      <button className="solid-btn full" disabled={busy}>{busy?"Patientez…":mode==="login"?"Se connecter":"Créer mon compte"} <ArrowRight size={17}/></button>
    </form><p className="switch-auth">{mode==="login"?"Pas encore de compte ?":"Vous avez déjà un compte ?"} <button onClick={()=>setMode(mode==="login"?"signup":"login")}>{mode==="login"?"Créer un compte":"Se connecter"}</button></p>
  </Modal>;
}

function RequestModal({close,selected,user,onLogin,toast}) {
  const [title,setTitle]=useState(selected?.title||""),[details,setDetails]=useState(""),[channel,setChannel]=useState("email"),[busy,setBusy]=useState(false);
  async function submit(e) {
    e.preventDefault();
    if(!user) return onLogin();
    if(!supabase) return toast("Supabase n’est pas configuré.");
    setBusy(true);
    const {error}=await supabase.from("client_requests").insert({user_id:user.id,service_id:selected?.id||null,title:title.trim(),details:details.trim(),preferred_channel:channel,status:"submitted"});
    setBusy(false);
    if(error) return toast(error.message);
    toast("Votre demande a bien été enregistrée."); close();
  }
  return <Modal close={close}><div className="modal-kicker">PARLONS DE VOTRE PROJET</div><h2>Comment pouvons-nous vous aider ?</h2><p className="modal-desc">Décrivez votre besoin. Notre équipe pourra l’étudier et revenir vers vous.</p>
    <form className="form-stack" onSubmit={submit}><Field label="Objet de la demande" value={title} onChange={setTitle} required/><label className="field"><span>Votre besoin</span><textarea rows="4" value={details} onChange={e=>setDetails(e.target.value)} required placeholder="Expliquez votre objectif, votre contexte et ce que vous souhaitez obtenir…"/></label><label className="field"><span>Canal de réponse préféré</span><select value={channel} onChange={e=>setChannel(e.target.value)}><option value="email">E-mail</option><option value="phone">Téléphone</option><option value="whatsapp">WhatsApp</option></select></label><button className="solid-btn full" disabled={busy}>{busy?"Envoi…":"Envoyer ma demande"} <Send size={17}/></button></form>
    {!user&&<p className="switch-auth">Vous devez être connecté pour envoyer une demande.</p>}
  </Modal>;
}

function ClientArea({requests,projects,notifications,user,onRefresh,onRequest}) {
  const [updates,setUpdates]=useState({});
  async function loadUpdates(id) { const {data}=await supabase.from("client_project_updates").select("*").eq("project_id",id).order("created_at",{ascending:false}); setUpdates(p=>({...p,[id]:data||[]})); }
  return <section className="section dashboard"><div className="eyebrow">ESPACE CLIENT</div><h1 className="page-title">Bonjour, bienvenue.</h1><p className="page-subtitle">{user.email} · Retrouvez ici vos échanges avec TANNAYT.</p>
    <div className="stats-grid"><Stat label="Demandes envoyées" value={requests.length}/><Stat label="Projets suivis" value={projects.length}/><Stat label="Notifications" value={notifications.length}/></div>
    <div className="dashboard-columns"><div className="panel"><div className="panel-heading"><h2>Mes demandes</h2><button className="small-action" onClick={onRequest}><Plus size={16}/> Nouvelle demande</button></div>
      {requests.length?requests.map(r=><div className="data-row" key={r.id}><div><b>{r.title}</b><small>{new Date(r.created_at).toLocaleDateString("fr-FR")}</small></div><span className="status-pill">{statusLabel(r.status)}</span></div>):<p className="muted">Vous n’avez pas encore envoyé de demande.</p>}
    </div><div className="panel"><div className="panel-heading"><h2>Mes projets</h2></div>
      {projects.length?projects.map(p=><div className="project-row" key={p.id}><div className="row-between"><b>{p.title}</b><span>{p.progress||0}%</span></div><div className="progress"><i style={{width:`${Math.max(0,Math.min(100,p.progress||0))}%`}}/></div><div className="row-between muted"><small>{statusLabel(p.status)}</small><button className="link-button" onClick={()=>loadUpdates(p.id)}>Voir les mises à jour</button></div>{updates[p.id]?.map(u=><p className="update-note" key={u.id}>{u.message}</p>)}</div>):<p className="muted">Aucun projet n’est encore associé à votre compte.</p>}
    </div></div>
  </section>;
}

function AdminArea({services,formations,requests,projects,onRefresh,toast}) {
  const [tab,setTab]=useState("overview"),[newItem,setNewItem]=useState(false),[kind,setKind]=useState("service");
  const [form,setForm]=useState({title:"",description:"",category:"",price:"",status:"draft",image_url:""});
  const [saving,setSaving]=useState(false);
  const tabs=[["overview","Vue générale"],["services","Services"],["formations","Formations"],["requests","Demandes"],["projects","Projets"]];
  async function saveItem(e) {
    e.preventDefault(); setSaving(true);
    const table=kind==="service"?"services":"formations";
    const payload={title:form.title,description:form.description,status:form.status};
    if(kind==="service") Object.assign(payload,{category:form.category||null,price:form.price===""?null:Number(form.price),image_url:form.image_url||null});
    else Object.assign(payload,{price:form.price===""?null:Number(form.price)});
    const {error}=await supabase.from(table).insert(payload);
    setSaving(false); if(error) return toast(error.message);
    setNewItem(false);setForm({title:"",description:"",category:"",price:"",status:"draft",image_url:""});await onRefresh();toast("Élément créé.");
  }
  async function setStatus(table,id,status) { const {error}=await supabase.from(table).update({status}).eq("id",id); if(error)toast(error.message);else{await onRefresh();toast("Statut mis à jour.");} }
  return <section className="section dashboard"><div className="eyebrow">DIRECTION GÉNÉRALE</div><h1 className="page-title">Console PDG</h1><p className="page-subtitle">Pilotage des offres et suivi des activités enregistrées dans TANNAYT.</p>
    <div className="admin-tabs">{tabs.map(([id,label])=><button key={id} className={tab===id?"selected":""} onClick={()=>setTab(id)}>{label}</button>)}</div>
    {tab==="overview"&&<><div className="stats-grid"><Stat label="Services" value={services.length}/><Stat label="Formations" value={formations.length}/><Stat label="Demandes clients" value={requests.length}/><Stat label="Projets" value={projects.length}/></div><div className="panel"><h2>Activité réelle</h2><p className="muted">Les indicateurs ci-dessus proviennent des enregistrements chargés depuis Supabase. Aucune activité fictive n’est ajoutée.</p><button className="solid-btn" onClick={()=>setTab("requests")}>Consulter les demandes <ArrowRight size={17}/></button></div></>}
    {(tab==="services"||tab==="formations")&&<div className="panel"><div className="panel-heading"><h2>{tab==="services"?"Catalogue des services":"Catalogue des formations"}</h2><button className="small-action" onClick={()=>{setKind(tab==="services"?"service":"formation");setNewItem(true)}}><Plus size={16}/> Ajouter</button></div>
      {(tab==="services"?services:formations).map(x=><div className="data-row" key={x.id}><div><b>{x.title}</b><small>{money(x.promotional_price??x.price)} · {x.category||"—"}</small></div><div className="row-actions"><span className="status-pill">{statusLabel(x.status)}</span><select aria-label="Statut" value={x.status||"draft"} onChange={e=>setStatus(tab==="services"?"services":"formations",x.id,e.target.value)}><option value="draft">Brouillon</option><option value="published">Publié</option><option value="active">Actif</option></select></div></div>)}
      {!((tab==="services"?services:formations).length)&&<p className="muted">Aucun élément pour le moment.</p>}
    </div>}
    {tab==="requests"&&<div className="panel"><h2>Demandes clients</h2>{requests.map(r=><div className="data-row" key={r.id}><div><b>{r.title}</b><small>{r.details}</small></div><div className="row-actions"><span className="status-pill">{statusLabel(r.status)}</span><select value={r.status} onChange={async e=>{const {error}=await supabase.from("client_requests").update({status:e.target.value}).eq("id",r.id);if(error)toast(error.message);else{await onRefresh();toast("Demande mise à jour.");}}}><option value="new">Nouveau</option><option value="pending">En attente</option><option value="accepted">Accepté</option><option value="rejected">Refusé</option><option value="completed">Terminé</option></select></div></div>)}{!requests.length&&<p className="muted">Aucune demande enregistrée.</p>}</div>}
    {tab==="projects"&&<div className="panel"><h2>Projets clients</h2>{projects.map(p=><div className="data-row" key={p.id}><div><b>{p.title}</b><small>{p.details||"Sans détail"}</small></div><span className="status-pill">{statusLabel(p.status)} · {p.progress}%</span></div>)}{!projects.length&&<p className="muted">Aucun projet enregistré.</p>}</div>}
    {newItem&&<Modal close={()=>setNewItem(false)}><div className="modal-kicker">ADMINISTRATION</div><h2>Ajouter {kind==="service"?"un service":"une formation"}</h2><form className="form-stack" onSubmit={saveItem}><Field label="Titre" value={form.title} onChange={v=>setForm({...form,title:v})} required/><label className="field"><span>Description</span><textarea rows="3" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>{kind==="service"&&<Field label="Catégorie" value={form.category} onChange={v=>setForm({...form,category:v})}/>}<Field label="Prix (GNF)" value={form.price} onChange={v=>setForm({...form,price:v})} type="number"/>{kind==="service"&&<Field label="URL de l’image" value={form.image_url} onChange={v=>setForm({...form,image_url:v})}/>}<label className="field"><span>Statut</span><select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="draft">Brouillon</option><option value="published">Publié</option></select></label><button className="solid-btn full" disabled={saving}>{saving?"Enregistrement…":"Enregistrer"} <Check size={17}/></button></form></Modal>}
  </section>;
}

function Stat({label,value}) { return <div className="stat-card"><span>{label}</span><b>{value}</b></div>; }
function Field({label,value,onChange,type="text",required=false}) { return <label className="field"><span>{label}</span><input type={type} value={value} onChange={e=>onChange(e.target.value)} required={required}/></label>; }
function Modal({children,close}) { return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&close()}><div className="modal"><button className="modal-close" onClick={close}><X/></button>{children}</div></div>; }

createRoot(document.getElementById("root")).render(<App/>);
