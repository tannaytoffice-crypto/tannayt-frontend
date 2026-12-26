import React, { useEffect, useState } from "react";

/**
 * TANNAYT — composants d'inscription Coach et de comptage PDG.
 *
 * Intégration dans src/main.jsx :
 * import { CoachSignup, PdgUserCounts } from "./CoachAccess.jsx";
 *
 * Dans le formulaire d'inscription existant, rendre <CoachSignup ... />
 * À l'intérieur du tableau de bord PDG, rendre <PdgUserCounts supabase={supabase} />.
 *
 * La base Supabase doit conserver les rôles techniques "trainer" et "client".
 */

export function CoachSignup({ supabase, onDone, onBack }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Le service d'inscription n'est pas encore configuré.");
      return;
    }
    if (!terms) {
      setMessage("Veuillez accepter les conditions générales.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: name.trim(),
            phone: phone.trim(),
            account_type: "trainer",
            communication_consent: consent,
            preferred_channel: "email",
            terms_version: "1.0"
          }
        }
      });
      if (error) throw error;

      if (!data.session) {
        setMessage(
          "Inscription enregistrée. Vérifiez votre boîte e-mail et confirmez votre adresse pour activer votre compte Coach."
        );
      } else {
        setMessage("Votre compte Coach est créé.");
        if (onDone) onDone(data);
      }
    } catch (error) {
      setMessage(error?.message || "Inscription impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section style={styles.card}>
      <h2 style={styles.title}>Créer mon compte Coach</h2>
      <p style={styles.help}>
        Rejoignez TANNAYT en tant que Coach. Après confirmation de votre e-mail,
        votre espace professionnel sera créé automatiquement.
      </p>
      <form onSubmit={submit} style={styles.form}>
        <label style={styles.label}>
          Nom complet
          <input style={styles.input} value={name} onChange={e => setName(e.target.value)} required autoComplete="name" />
        </label>
        <label style={styles.label}>
          Adresse e-mail
          <input style={styles.input} type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label style={styles.label}>
          Téléphone
          <input style={styles.input} type="tel" value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" />
        </label>
        <label style={styles.label}>
          Mot de passe
          <input style={styles.input} type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" />
        </label>
        <label style={styles.check}>
          <input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} />
          J'accepte les conditions générales de TANNAYT.
        </label>
        <label style={styles.check}>
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
          J'accepte de recevoir des communications de TANNAYT (facultatif).
        </label>
        {message && <p role="status" style={styles.message}>{message}</p>}
        <button style={styles.button} type="submit" disabled={busy}>
          {busy ? "Création en cours…" : "Créer mon compte Coach"}
        </button>
        {onBack && <button type="button" style={styles.back} onClick={onBack}>Retour</button>}
      </form>
    </section>
  );
}

export function PdgUserCounts({ supabase }) {
  const [counts, setCounts] = useState({ trainers: 0, clients: 0 });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        if (active) {
          setError("Connexion Supabase indisponible.");
          setLoading(false);
        }
        return;
      }
      const { data, error: rpcError } = await supabase.rpc("get_pdg_user_counts");
      if (!active) return;
      if (rpcError) {
        setError("Les compteurs ne sont pas accessibles : " + rpcError.message);
      } else {
        setCounts({
          trainers: Number(data?.trainers ?? 0),
          clients: Number(data?.clients ?? 0)
        });
        setError("");
      }
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [supabase]);

  return (
    <div style={styles.stats} aria-live="polite">
      <div style={styles.stat}>
        <span style={styles.number}>{loading ? "…" : counts.trainers}</span>
        <span style={styles.caption}>Coachs inscrits</span>
      </div>
      <div style={styles.stat}>
        <span style={styles.number}>{loading ? "…" : counts.clients}</span>
        <span style={styles.caption}>Clients utilisateurs</span>
      </div>
      {error && <p role="alert" style={styles.error}>{error}</p>}
    </div>
  );
}

const styles = {
  card: { maxWidth: 520, margin: "24px auto", padding: 24, border: "1px solid #ddd", borderRadius: 14, background: "#fff", color: "#202124", fontFamily: "Arial, sans-serif" },
  title: { margin: "0 0 8px", fontSize: 24 },
  help: { color: "#5f6368", lineHeight: 1.5 },
  form: { display: "grid", gap: 14 },
  label: { display: "grid", gap: 6, fontWeight: 600, fontSize: 14 },
  input: { width: "100%", boxSizing: "border-box", padding: 12, border: "1px solid #bbb", borderRadius: 8, fontSize: 16 },
  check: { display: "flex", alignItems: "flex-start", gap: 9, fontSize: 14, lineHeight: 1.4 },
  message: { padding: 12, borderRadius: 8, background: "#f1f5f9", lineHeight: 1.45 },
  button: { border: 0, borderRadius: 8, padding: 13, background: "#14532d", color: "#fff", fontSize: 16, fontWeight: 700 },
  back: { border: "1px solid #bbb", borderRadius: 8, padding: 12, background: "#fff", fontSize: 15 },
  stats: { display: "flex", flexWrap: "wrap", gap: 12, margin: "16px 0" },
  stat: { minWidth: 150, padding: 16, border: "1px solid #ddd", borderRadius: 12, display: "grid", gap: 6 },
  number: { fontSize: 30, fontWeight: 700 },
  caption: { color: "#5f6368", fontSize: 14 },
  error: { width: "100%", color: "#a11", fontSize: 13 }
};

export default CoachSignup;
