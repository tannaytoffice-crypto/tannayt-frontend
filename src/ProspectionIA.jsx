import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, RefreshCw, Search, ExternalLink, ShieldCheck, Check, X, Mail, MessageCircle } from "lucide-react";

const value = (v) => (v === null || v === undefined || v === "" ? "À compléter / vérifier" : v);

function Info({ label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return <div className="prospect-info"><b>{label}</b><span>{children}</span></div>;
}

export default function ProspectionIA({ supabase, toast, workspace = null, audience = "pdg" }) {
  const [sector, setSector] = useState("Petites entreprises, commerces, startups et indépendants");
  const [city, setCity] = useState("Monde entier");
  const [maxResults, setMaxResults] = useState("5");
  const [loading, setLoading] = useState(false);
  const [leads, setLeads] = useState([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("Tous");
  const [search, setSearch] = useState("");
  const [reviewingId, setReviewingId] = useState(null);

  async function loadLeads() {
    let query = supabase.from("prospecting_leads").select("*")
      .order("created_at", { ascending: false }).limit(100);
    query = workspace?.id ? query.eq("workspace_id", workspace.id) : query.is("workspace_id", null);
    const { data, error } = await query;
    if (error) { setError(error.message); setLoadingLeads(false); return; }
    setError("");
    setLeads(data || []);
    setLoadingLeads(false);
  }

  useEffect(() => { loadLeads(); }, [workspace?.id]);

  async function reviewLead(lead, decision) {
    if (reviewingId) return;
    setReviewingId(lead.id);
    setError("");
    try {
      const reviewedAt = new Date().toISOString();
      let updateQuery = supabase.from("prospecting_leads").update({
        approval_status: decision,
        reviewed_at: reviewedAt
      }).eq("id", lead.id);
      updateQuery = workspace?.id ? updateQuery.eq("workspace_id", workspace.id) : updateQuery.is("workspace_id", null);
      const { error } = await updateQuery;
      if (error) throw error;
      setLeads((current) => current.map((item) => item.id === lead.id
        ? { ...item, approval_status: decision, reviewed_at: reviewedAt } : item));
      toast(decision === "approved" ? "Brouillon validé par le PDG." : "Brouillon refusé.");
    } catch (err) {
      setError(err?.message || "La décision n'a pas pu être enregistrée.");
    } finally {
      setReviewingId(null);
    }
  }

  async function launch(e) {
    e.preventDefault();
    const count = Math.max(1, Math.min(10, Number(maxResults) || 5));
    setLoading(true);
    setError("");
    try {
      const { data, error } = await supabase.functions.invoke("prospecting-search", {
        body: { sector, city, max_results: count, workspace_id: workspace?.id || null }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      await loadLeads();
      toast(data?.message || `Prospection terminée : ${data?.count ?? "résultats"} résultat(s).`);
    } catch (err) {
      setError(err?.message || "La prospection a échoué.");
    } finally { setLoading(false); }
  }

  const filtered = useMemo(() => leads.filter((lead) => {
    const score = String(lead.lead_score ?? "").toUpperCase();
    const grade = String(lead.opportunity_grade ?? lead.priority ?? lead.grade ?? lead.score_label ?? "").toUpperCase();
    const label = grade || (["A", "B", "C"].includes(score) ? score : "");
    const matchesFilter = filter === "Tous" || label === filter.toUpperCase();
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || [lead.company_name, lead.sector, lead.city, lead.identified_need,
      lead.suggested_service, lead.contact_name].some((x) => String(x || "").toLowerCase().includes(q));
    return matchesFilter && matchesSearch;
  }), [leads, filter, search]);

  const countGrade = (grade) => leads.filter((lead) => {
    const score = String(lead.lead_score ?? "").toUpperCase();
    const label = String(lead.opportunity_grade ?? lead.priority ?? lead.grade ?? lead.score_label ?? score).toUpperCase();
    return label === grade;
  }).length;

  return (
    <>
    <style>{`.prospecting-panel{color:#eef1fa}.prospecting-panel .muted{color:#cbd4e8}.prospecting-panel .prospect-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:22px 0}.prospecting-panel .prospect-stats>div{padding:14px;border:1px solid #c9982a66;border-radius:10px;background:#071633}.prospecting-panel .prospect-stats small{display:block;color:#cbd4e8;font-size:11px}.prospecting-panel .prospect-stats b{display:block;color:#f2c45a;font-size:25px;margin-top:5px}.prospect-info{display:grid;grid-template-columns:minmax(120px,28%) 1fr;gap:12px;padding:9px 0;border-bottom:1px solid #ffffff18;overflow-wrap:anywhere}.prospect-info>b{color:#f2c45a;font-size:12px}.prospect-info>span{color:#eef1fa;font-size:13px}.prospect-info a{color:#f2c45a}.prospect-list-heading{display:flex;justify-content:space-between;align-items:center;gap:14px;margin:28px 0 12px}.prospect-list-heading h3{font-size:19px!important}.prospect-search{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #66708f;border-radius:8px}.prospect-search input{min-width:0;border:0;background:transparent;color:#fff;outline:0}.prospect-filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}.prospect-filters button{border:1px solid #c9982a66;border-radius:20px;padding:7px 12px;background:#071633;color:#eef1fa}.prospect-filters button.selected{background:#e3b649;color:#07122b}.prospect-card{border:1px solid #c9982a66;border-radius:10px;margin:10px 0;background:#071633;overflow:hidden}.prospect-card summary{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:15px;cursor:pointer;list-style:none}.prospect-card summary::-webkit-details-marker{display:none}.prospect-card summary b{display:block;color:#f2c45a}.prospect-card summary small{display:block;color:#cbd4e8;margin-top:5px}.prospect-grade{padding:6px 10px;border-radius:20px;background:#e3b649;color:#07122b;font-size:12px;font-weight:800;white-space:nowrap}.prospect-details{padding:0 15px 15px}.prospect-details h4{color:#f2c45a;margin:20px 0 8px}.prospect-approval{display:flex;gap:8px;align-items:flex-start;color:#f2d99a;font-size:12px;padding:12px;background:#15264a;border-radius:8px}.prospect-review-actions{display:flex;gap:9px;flex-wrap:wrap;margin:12px 0}.prospect-review-actions button,.prospect-review-actions a{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid #d4aa4e;border-radius:8px;padding:10px 13px;background:#e3b649;color:#07122b;font-weight:700;text-decoration:none;font-size:12px}.prospect-review-actions .reject{background:transparent;color:#f2d99a}.prospect-review-status{font-size:12px;color:#f2d99a;margin:8px 0}.prospect-error{color:#ffb6a8!important}.prospecting-panel .field input,.prospecting-panel .field textarea{background:#050c24;color:#fff;border-color:#66708f}@media(max-width:650px){.prospecting-panel .prospect-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.prospect-list-heading{align-items:stretch;flex-direction:column}.prospect-search input{width:100%}.prospect-info{grid-template-columns:1fr;gap:4px}.prospect-card summary{align-items:flex-start}.prospect-grade{font-size:10px}}`}</style>
    <div className="panel prospecting-panel">
      <div className="panel-heading">
        <div>
          <h2>{audience === "coach" ? "Prospection IA — Mon activité" : "Prospection IA — Console PDG"}</h2>
          <p className="muted">Recherche de petites structures, commerces, startups et indépendants.
            Recherchez des petites entreprises et indépendants partout dans le monde, notamment ceux susceptibles de bénéficier d’automatisations. Chaque dossier reste privé à cet espace et doit être validé avant tout contact.</p>
        </div>
        <button type="button" className="small-action" onClick={loadLeads} disabled={loading || loadingLeads}>
          <RefreshCw size={15} /> Actualiser
        </button>
      </div>
      <div className="prospect-stats">
        <div><small>Prospects enregistrés</small><b>{leads.length}</b></div>
        <div><small>Priorité A</small><b>{countGrade("A")}</b></div>
        <div><small>Priorité B</small><b>{countGrade("B")}</b></div>
        <div><small>Priorité C</small><b>{countGrade("C")}</b></div>
      </div>
      <form className="form-stack" onSubmit={launch}>
        <label className="field"><span>Activités à rechercher</span>
          <textarea rows="3" value={sector} onChange={(e) => setSector(e.target.value)} required /></label>
        <label className="field"><span>Pays, ville ou zone (par défaut : monde entier)</span>
          <input value={city} onChange={(e) => setCity(e.target.value)} required /></label>
        <label className="field"><span>Nombre de résultats (1 à 10)</span>
          <input type="number" min="1" max="10" value={maxResults} onChange={(e) => setMaxResults(e.target.value)} required /></label>
        <button className="solid-btn full" disabled={loading}>
          {loading ? "Recherche en cours…" : "Lancer la prospection"} <ArrowRight size={17} />
        </button>
      </form>
      {error && <p role="alert" className="muted prospect-error">Erreur : {error}</p>}
      <div className="prospect-list-heading">
        <h3>Résultats et dossiers commerciaux ({filtered.length})</h3>
        <label className="prospect-search"><Search size={15} />
          <input placeholder="Rechercher un prospect…" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      </div>
      <div className="prospect-filters">
        {["Tous", "A", "B", "C"].map((item) => <button key={item} type="button"
          className={filter === item ? "selected" : ""} onClick={() => setFilter(item)}>
          {item === "Tous" ? "Tous" : `Priorité ${item}`}</button>)}
      </div>
      {loadingLeads ? <p className="muted">Chargement des dossiers…</p> : !filtered.length ? <p className="muted">Aucun prospect ne correspond à ce filtre. Lance une recherche ou actualise les résultats.</p> :
        filtered.map((lead) => <details className="prospect-card" key={lead.id}>
          <summary><span><b>{value(lead.company_name)}</b>
            <small>{value(lead.city)} · {value(lead.sector)}</small></span>
            <span className="prospect-grade">{value(lead.opportunity_grade ?? lead.priority ?? lead.grade ?? lead.score_label ?? lead.lead_score)}</span></summary>
          <div className="prospect-details">
            <h4>Profil et coordonnées</h4>
            <Info label="Site web">{lead.website && <a href={lead.website} target="_blank" rel="noreferrer">{lead.website} <ExternalLink size={12} /></a>}</Info>
            <Info label="Type de structure">{lead.prospect_type}</Info>
            <Info label="Ancienneté">{lead.business_stage}</Info>
            <Info label="Contact">{lead.contact_name}</Info>
            <Info label="E-mail">{lead.contact_email}</Info>
            <Info label="Téléphone">{lead.contact_phone}</Info>
            <Info label="Source">{lead.source_url && <a href={lead.source_url} target="_blank" rel="noreferrer">Consulter la source <ExternalLink size={12} /></a>}</Info>
            <Info label="Éléments observés">{lead.evidence}</Info>
            <h4>Analyse commerciale</h4>
            <Info label="Besoin potentiel">{lead.identified_need}</Info>
            <Info label="Pourquoi cette priorité">{lead.opportunity_reasons ?? lead.score_reason ?? lead.reason}</Info>
            <Info label="Idées d'automatisation">{lead.automation_ideas}</Info>
            <Info label="Service TANNAYT suggéré">{lead.suggested_service}</Info>
            <Info label="Stratégie d'approche">{lead.approach_strategy}</Info>
            <Info label="Réponses aux objections">{lead.objection_handling}</Info>
            <h4>Brouillon à valider par le PDG</h4>
            <Info label="Objet du message">{lead.draft_subject}</Info>
            <Info label="Message préparé">{lead.draft_message}</Info>
            <p className="prospect-review-status">Décision {audience === "coach" ? "Coach" : "PDG"} : {lead.approval_status === "approved" ? "Brouillon validé" : lead.approval_status === "rejected" ? "Brouillon refusé" : "En attente de validation"}</p>
            <div className="prospect-review-actions">
              {lead.approval_status !== "approved" && <button type="button" disabled={reviewingId === lead.id}
                onClick={() => reviewLead(lead, "approved")}><Check size={15}/>{reviewingId === lead.id ? "Enregistrement…" : "Valider le brouillon"}</button>}
              {lead.approval_status !== "rejected" && <button type="button" className="reject" disabled={reviewingId === lead.id}
                onClick={() => reviewLead(lead, "rejected")}><X size={15}/>Refuser</button>}
              {lead.approval_status === "approved" && lead.contact_email && <a href={`mailto:${encodeURIComponent(lead.contact_email)}?subject=${encodeURIComponent(lead.draft_subject || "")}&body=${encodeURIComponent(lead.draft_message || "")}`}><Mail size={15}/>Ouvrir l'e-mail</a>}
              {lead.approval_status === "approved" && !lead.contact_email && lead.contact_phone && <a href={`https://wa.me/${String(lead.contact_phone).replace(/[^0-9]/g, "")}?text=${encodeURIComponent(lead.draft_message || "")}`} target="_blank" rel="noreferrer"><MessageCircle size={15}/>Préparer WhatsApp</a>}
            </div>
            <p className="prospect-approval"><ShieldCheck size={15} />
              La validation autorise uniquement l'ouverture d'un brouillon. Relisez-le et choisissez vous-même de l'envoyer. TANNAYT n'envoie rien en arrière-plan.</p>
          </div>
        </details>)}
    </div>
    </>
  );
}
