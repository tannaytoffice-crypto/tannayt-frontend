import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, RefreshCw, Search, ExternalLink, ShieldCheck } from "lucide-react";

const value = (v) => (v === null || v === undefined || v === "" ? "À compléter / vérifier" : v);

function Info({ label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return <div className="prospect-info"><b>{label}</b><span>{children}</span></div>;
}

export default function ProspectionIA({ supabase, toast }) {
  const [sector, setSector] = useState("Petites entreprises, commerces, startups et indépendants");
  const [city, setCity] = useState("Conakry, Guinée");
  const [maxResults, setMaxResults] = useState("5");
  const [loading, setLoading] = useState(false);
  const [leads, setLeads] = useState([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("Tous");
  const [search, setSearch] = useState("");

  async function loadLeads() {
    const { data, error } = await supabase.from("prospecting_leads").select("*")
      .order("created_at", { ascending: false }).limit(100);
    if (error) { setError(error.message); setLoadingLeads(false); return; }
    setError("");
    setLeads(data || []);
    setLoadingLeads(false);
  }

  useEffect(() => { loadLeads(); }, []);

  async function launch(e) {
    e.preventDefault();
    const count = Math.max(1, Math.min(10, Number(maxResults) || 5));
    setLoading(true);
    setError("");
    try {
      const { data, error } = await supabase.functions.invoke("prospecting-search", {
        body: { sector, city, max_results: count }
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
    <div className="panel prospecting-panel">
      <div className="panel-heading">
        <div>
          <h2>Prospection IA — Console PDG</h2>
          <p className="muted">Recherche de petites structures, commerces, startups et indépendants.
            Les informations publiques doivent être vérifiées avant toute prise de contact.</p>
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
        <label className="field"><span>Ville / zone</span>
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
            <p className="prospect-approval"><ShieldCheck size={15} />
              Aucun message n'est envoyé automatiquement. Toute prise de contact attend l'accord explicite du PDG.</p>
          </div>
        </details>)}
    </div>
  );
}
