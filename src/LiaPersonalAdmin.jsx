import React, { useEffect, useState } from "react";

const DEFAULT_SETTINGS = {
  assistant_name: "Lia",
  default_tone: "naturel, chaleureux et respectueux",
  writing_style_notes: "",
  response_mode: "draft_only",
  auto_reply_greetings: false,
  auto_reply_simple_acknowledgements: false,
  disclose_if_asked: true,
  min_response_delay_seconds: 30,
  max_response_delay_seconds: 600,
  digest_enabled: true,
  digest_frequency: "daily",
  urgent_alerts_enabled: true,
  enabled: false
};

export default function LiaPersonalAdmin({ supabase, user, toast }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [contacts, setContacts] = useState([]);
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingContactId, setEditingContactId] = useState(null);
  const [contact, setContact] = useState({ display_name: "", identifiers: "", relationship: "", context_notes: "", response_instructions: "", preferred_tone: "default", auto_reply_allowed: false });
  const [channel, setChannel] = useState({ channel: "whatsapp_business", account_label: "WhatsApp Business principal", phone_number: "+224 622 145 556" });

  async function load() {
    if (!user?.id) return;
    setLoading(true);
    const [s, c, ch] = await Promise.all([
      supabase.from("pdg_lia_settings").select("*").eq("owner_id", user.id).maybeSingle(),
      supabase.from("pdg_lia_contacts").select("*").eq("owner_id", user.id).order("display_name"),
      supabase.from("pdg_lia_channels").select("*").eq("owner_id", user.id).order("created_at")
    ]);
    if (s.error || c.error || ch.error) toast?.("Lia : " + (s.error || c.error || ch.error).message);
    if (s.data) setSettings({ ...DEFAULT_SETTINGS, ...s.data });
    setContacts(c.data || []);
    setChannels(ch.data || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, [user?.id]);

  function change(key, value) { setSettings(old => ({ ...old, [key]: value })); }
  async function saveSettings(e) {
    e.preventDefault();
    if (!user?.id) return;
    if (Number(settings.min_response_delay_seconds) > Number(settings.max_response_delay_seconds)) return toast?.("Le délai minimum doit être inférieur ou égal au délai maximum.");
    setSaving(true);
    const { error } = await supabase.from("pdg_lia_settings").update({
      assistant_name: settings.assistant_name,
      default_tone: settings.default_tone,
      writing_style_notes: settings.writing_style_notes,
      response_mode: settings.response_mode,
      auto_reply_greetings: settings.auto_reply_greetings,
      auto_reply_simple_acknowledgements: settings.auto_reply_simple_acknowledgements,
      disclose_if_asked: true,
      min_response_delay_seconds: Number(settings.min_response_delay_seconds),
      max_response_delay_seconds: Number(settings.max_response_delay_seconds),
      digest_enabled: settings.digest_enabled,
      digest_frequency: settings.digest_frequency,
      urgent_alerts_enabled: settings.urgent_alerts_enabled,
      enabled: settings.enabled,
      updated_at: new Date().toISOString()
    }).eq("owner_id", user.id);
    setSaving(false);
    if (error) return toast?.("Enregistrement impossible : " + error.message);
    toast?.("Consignes de Lia enregistrées.");
  }
  function resetContactForm() {
    setEditingContactId(null);
    setContact({ display_name: "", identifiers: "", relationship: "", context_notes: "", response_instructions: "", preferred_tone: "default", auto_reply_allowed: false });
  }
  function editContact(c) {
    setEditingContactId(c.id);
    setContact({ display_name: c.display_name || "", identifiers: Array.isArray(c.identifiers) ? c.identifiers.join(", ") : (c.identifiers || ""), relationship: c.relationship || "", context_notes: c.context_notes || "", response_instructions: c.response_instructions || "", preferred_tone: c.preferred_tone || "default", auto_reply_allowed: Boolean(c.auto_reply_allowed) });
  }
  async function saveContact(e) {
    e.preventDefault();
    if (!user?.id || !contact.display_name.trim()) return;
    const payload = { ...contact, owner_id: user.id, identifiers: contact.identifiers.split(",").map(x => x.trim()).filter(Boolean) };
    const query = editingContactId
      ? supabase.from("pdg_lia_contacts").update(payload).eq("id", editingContactId).eq("owner_id", user.id)
      : supabase.from("pdg_lia_contacts").insert(payload);
    const { error } = await query;
    if (error) return toast?.("Fiche non enregistrée : " + error.message);
    const wasEditing = Boolean(editingContactId);
    resetContactForm();
    await load(); toast?.(wasEditing ? "Fiche personnelle modifiée." : "Fiche personnelle ajoutée.");
  }
  async function removeContact(id) {
    const { error } = await supabase.from("pdg_lia_contacts").delete().eq("id", id).eq("owner_id", user.id);
    if (error) return toast?.(error.message);
    await load(); toast?.("Fiche supprimée.");
  }
  async function addChannel(e) {
    e.preventDefault();
    const { error } = await supabase.from("pdg_lia_channels").insert({ ...channel, owner_id: user.id, connection_status: "not_connected", enabled: false });
    if (error) return toast?.("Compte non ajouté : " + error.message);
    setChannel({ channel: "whatsapp_personal", account_label: "WhatsApp personnel", phone_number: "+224 614 093 781" });
    await load(); toast?.("Compte ajouté. Il n'est pas encore connecté.");
  }
  const label = id => ({ whatsapp_business: "WhatsApp Business", whatsapp_personal: "WhatsApp normal", gmail: "Gmail", facebook_messenger: "Facebook Messenger", instagram: "Instagram", sms: "SMS" }[id] || id);
  if (!user?.id) return <div className="panel"><h2>Lia — Secrétariat personnel du PDG</h2><p className="muted">Session PDG non identifiée. Recharge la page après connexion.</p></div>;
  return <div className="lia-admin">
    <div className="panel">
      <div className="panel-heading"><h2>Lia — Secrétariat personnel du PDG</h2><span className="status-pill">Privé · PDG uniquement</span></div>
      <p className="muted">Configure son ton, ses délais, les réponses autorisées et les informations qu'elle doit connaître. Les réponses automatiques restent désactivées tant que tu ne les actives pas.</p>
      {loading ? <p className="muted">Chargement…</p> : <form className="form-stack" onSubmit={saveSettings}>
        <label className="field"><span>Nom de l'assistante</span><input value={settings.assistant_name} onChange={e=>change("assistant_name",e.target.value)}/></label>
        <label className="field"><span>Ton habituel</span><input value={settings.default_tone} onChange={e=>change("default_tone",e.target.value)}/></label>
        <label className="field"><span>Consignes de style et expressions à utiliser</span><textarea rows="4" value={settings.writing_style_notes} onChange={e=>change("writing_style_notes",e.target.value)} placeholder="Tes expressions, ta façon de saluer, le niveau de familiarité…"/></label>
        <label className="field"><span>Mode de réponse</span><select value={settings.response_mode} onChange={e=>change("response_mode",e.target.value)}><option value="draft_only">Préparer les réponses pour validation</option><option value="auto_allowed_categories">Répondre automatiquement aux catégories autorisées</option></select></label>
        <div className="field"><span>Délai variable avant une réponse</span><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}><label className="field"><span>Minimum (secondes)</span><input type="number" min="30" max="600" value={settings.min_response_delay_seconds} onChange={e=>change("min_response_delay_seconds",e.target.value)}/></label><label className="field"><span>Maximum (secondes)</span><input type="number" min="30" max="600" value={settings.max_response_delay_seconds} onChange={e=>change("max_response_delay_seconds",e.target.value)}/></label></div><small className="muted">Exemple : 30 à 600 secondes. Le délai sert à éviter les réponses instantanées systématiques, pas à tromper quelqu'un sur l'identité de l'interlocuteur.</small></div>
        <label className="checkline"><input type="checkbox" checked={settings.auto_reply_greetings} onChange={e=>change("auto_reply_greetings",e.target.checked)}/> Autoriser les réponses automatiques aux simples salutations.</label>
        <label className="checkline"><input type="checkbox" checked={settings.auto_reply_simple_acknowledgements} onChange={e=>change("auto_reply_simple_acknowledgements",e.target.checked)}/> Autoriser les réponses automatiques aux accusés de réception simples.</label>
        <label className="checkline"><input type="checkbox" checked={settings.digest_enabled} onChange={e=>change("digest_enabled",e.target.checked)}/> Recevoir des comptes rendus regroupés.</label>
        <label className="field"><span>Fréquence des comptes rendus</span><select value={settings.digest_frequency} onChange={e=>change("digest_frequency",e.target.value)}><option value="daily">Une fois par jour</option><option value="twice_daily">Deux fois par jour</option><option value="important_only">Uniquement les éléments importants</option></select></label>
        <label className="checkline"><input type="checkbox" checked={settings.urgent_alerts_enabled} onChange={e=>change("urgent_alerts_enabled",e.target.checked)}/> M'alerter immédiatement en cas d'urgence.</label>
        <label className="checkline"><input type="checkbox" checked={settings.enabled} onChange={e=>change("enabled",e.target.checked)}/> Activer Lia après la connexion des canaux et la vérification des règles.</label>
        <button className="solid-btn full" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer mes consignes"}</button>
      </form>}
    </div>
    <div className="panel">
      <div className="panel-heading"><h2>Mémoire des personnes</h2><span className="status-pill">{contacts.length} fiche(s)</span></div>
      <p className="muted">Ajoute Kayesjatou, Mamadou et les personnes que Lia doit reconnaître. Ces notes restent privées dans ton espace PDG.</p>
      <form className="form-stack" onSubmit={saveContact}>
        <label className="field"><span>Nom de la personne</span><input required value={contact.display_name} onChange={e=>setContact({...contact,display_name:e.target.value})} placeholder="Ex. Kayesjatou"/></label>
        <label className="field"><span>Numéro(s) ou identifiant(s), séparés par des virgules</span><input value={contact.identifiers} onChange={e=>setContact({...contact,identifiers:e.target.value})} placeholder="+224…"/></label>
        <label className="field"><span>Relation avec cette personne</span><input value={contact.relationship} onChange={e=>setContact({...contact,relationship:e.target.value})} placeholder="Amie, client, partenaire…"/></label>
        <label className="field"><span>Informations et contexte à connaître</span><textarea rows="3" value={contact.context_notes} onChange={e=>setContact({...contact,context_notes:e.target.value})}/></label>
        <label className="field"><span>Consignes particulières pour lui répondre</span><textarea rows="3" value={contact.response_instructions} onChange={e=>setContact({...contact,response_instructions:e.target.value})}/></label>
        <label className="checkline"><input type="checkbox" checked={contact.auto_reply_allowed} onChange={e=>setContact({...contact,auto_reply_allowed:e.target.checked})}/> Autoriser les réponses automatiques pour cette personne (uniquement catégories simples).</label>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className="small-action" type="submit">{editingContactId ? "Enregistrer les modifications" : "Ajouter cette fiche"}</button>{editingContactId && <button className="outline-btn compact" type="button" onClick={resetContactForm}>Annuler</button>}</div>
      </form>
      {contacts.map(c=><div className="data-row" key={c.id}><div><b>{c.display_name}</b><small>{c.relationship || "Relation non précisée"} · {c.context_notes || "Aucun contexte ajouté"}</small></div><div className="row-actions"><button className="small-action" onClick={()=>editContact(c)}>Modifier</button><button className="small-action" onClick={()=>removeContact(c.id)}>Supprimer</button></div></div>)}
    </div>
    <div className="panel">
      <div className="panel-heading"><h2>Comptes de communication</h2><span className="status-pill">{channels.length} compte(s)</span></div>
      <p className="muted">Les comptes sont enregistrés comme non connectés. Aucun message ne sera lu ou envoyé avant la connexion officielle et ton activation.</p>
      <form className="form-stack" onSubmit={addChannel}>
        <label className="field"><span>Canal</span><select value={channel.channel} onChange={e=>setChannel({...channel,channel:e.target.value})}><option value="whatsapp_business">WhatsApp Business</option><option value="whatsapp_personal">WhatsApp normal</option><option value="gmail">Gmail</option><option value="facebook_messenger">Facebook Messenger</option><option value="instagram">Instagram</option><option value="sms">SMS</option></select></label>
        <label className="field"><span>Nom du compte</span><input value={channel.account_label} onChange={e=>setChannel({...channel,account_label:e.target.value})}/></label>
        <label className="field"><span>Numéro ou identifiant du compte</span><input value={channel.phone_number} onChange={e=>setChannel({...channel,phone_number:e.target.value})}/></label>
        <button className="small-action" type="submit">Enregistrer ce compte</button>
      </form>
      {channels.map(c=><div className="data-row" key={c.id}><div><b>{label(c.channel)} · {c.account_label}</b><small>{c.phone_number || "Identifiant non renseigné"} · {c.connection_status === "connected" ? "Connecté" : "Non connecté"}</small></div><span className="status-pill">{c.enabled ? "Activé" : "Inactif"}</span></div>)}
    </div>
  </div>;
}
