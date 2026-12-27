import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

function classify(evidence: string, url: string) {
  const text = evidence.toLowerCase();
  const strong = ["gestion manuelle", "sur papier", "cahier", "sans site", "pas de site", "réservation par téléphone", "commande par whatsapp", "contactez-nous par whatsapp", "devis par téléphone"];
  const medium = ["réservation", "commande", "livraison", "inscription", "formation", "plusieurs agences", "catalogue", "services aux entreprises"];
  const hitsA = strong.filter(x => text.includes(x));
  const hitsB = medium.filter(x => text.includes(x));
  if (hitsA.length >= 1) return { grade: "A", reason: "Indice public explicite pouvant signaler une tâche manuelle ou un parcours client peu automatisé : " + hitsA.join(", ") + ". À confirmer directement auprès de l'entreprise." };
  if (hitsB.length >= 2) return { grade: "B", reason: "Plusieurs activités publiques peuvent nécessiter un suivi structuré : " + hitsB.join(", ") + ". Le besoin réel reste à confirmer." };
  if (hitsB.length === 1 || !url) return { grade: "C", reason: "Un indice d'activité commerciale a été repéré, mais les informations disponibles ne suffisent pas à confirmer un besoin concret." };
  return { grade: "À vérifier", reason: "Les informations publiques trouvées ne démontrent pas encore un problème opérationnel ni un besoin d'automatisation." };
}
function serviceFor(text: string) {
  const s = text.toLowerCase();
  if (/école|formation|centre|université/.test(s)) return "Site et formulaire d'inscription, suivi des apprenants, rappels et gestion des demandes.";
  if (/restaurant|hôtel|tourisme|voyage/.test(s)) return "Catalogue ou site vitrine, demandes et réservations centralisées, réponses types et suivi client.";
  if (/commerce|boutique|magasin|vente|distribution/.test(s)) return "Catalogue numérique, collecte des commandes, suivi des clients et relances commerciales.";
  if (/immobilier|agence/.test(s)) return "Site de présentation des biens, formulaire de demande, qualification et suivi des prospects.";
  if (/association|ong|organisation/.test(s)) return "Site de présentation, formulaires d'adhésion ou de demande, suivi des activités et documents.";
  if (/construction|bâtiment|artisan/.test(s)) return "Demandes de devis structurées, suivi des chantiers et relances clients.";
  return "Site professionnel, formulaires de demandes, suivi commercial et automatisation progressive des tâches répétitives.";
}
function draftFor(name: string, city: string, service: string, evidence: string) {
  const safeEvidence = evidence.trim().slice(0, 450);
  const subject = "Échange autour de la simplification de vos activités";
  const message = `Bonjour,

Je me permets de vous écrire après avoir découvert ${name}${city ? " à " + city : ""} à travers des informations accessibles publiquement.

Je développe actuellement le projet TANNAYT, orienté vers l'automatisation, les outils numériques et l'intelligence artificielle pour les petites entreprises et les entrepreneurs.

À partir des informations publiques consultées${safeEvidence ? " — notamment : " + safeEvidence : ""} — une piste qui pourrait mériter discussion serait : ${service}

Je ne présume pas que vous rencontrez ce problème : je souhaiterais d'abord comprendre votre fonctionnement et savoir si cette piste vous serait réellement utile.

Seriez-vous disponible pour un bref échange, si le sujet vous intéresse ?

Bien cordialement,
Projet TANNAYT`;
  return { subject, message };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  try {
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Connexion requise." }, 401);
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const tavilyKey = Deno.env.get("TAVILY_API_KEY");
    if (!supabaseUrl || !supabaseKey) return json({ error: "Configuration Supabase incomplète." }, 500);
    if (!tavilyKey) return json({ error: "La clé Tavily TAVILY_API_KEY est absente." }, 500);

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "Session non valide. Reconnecte-toi." }, 401);
    const userId = userData.user.id;
    const { data: profile, error: profileError } = await supabase.from("profiles")
      .select("role").eq("id", userId).maybeSingle();
    if (profileError) return json({ error: "Impossible de vérifier le rôle du compte." }, 500);
    if (profile?.role !== "pdg" && profile?.role !== "trainer") {
      return json({ error: "Accès réservé au PDG et aux Coachs autorisés." }, 403);
    }

    let body: { sector?: string; city?: string; max_results?: number; workspace_id?: string | null };
    try { body = await req.json(); } catch { return json({ error: "Paramètres invalides." }, 400); }
    let workspaceId: string | null = null;
    if (profile.role === "trainer") {
      const requestedWorkspaceId = String(body.workspace_id || "").trim();
      if (!requestedWorkspaceId) return json({ error: "Espace Coach manquant." }, 400);
      const { data: membership, error: membershipError } = await supabase
        .from("trainer_workspace_members")
        .select("workspace_id,trainer_workspaces!inner(status)")
        .eq("workspace_id", requestedWorkspaceId)
        .eq("user_id", userId)
        .eq("status", "active")
        .eq("trainer_workspaces.status", "active")
        .maybeSingle();
      if (membershipError) return json({ error: "Impossible de vérifier l'accès à cet espace Coach." }, 500);
      if (!membership) return json({ error: "Accès refusé à cet espace Coach." }, 403);
      workspaceId = requestedWorkspaceId;
    } else if (body.workspace_id) {
      return json({ error: "Le PDG utilise son espace de prospection général." }, 400);
    }

    const sector = (body.sector || "petites entreprises, commerces, startups, indépendants").trim().slice(0, 180);
    const city = (body.city || "Conakry, Guinée").trim().slice(0, 100);
    const maxResults = Math.max(1, Math.min(10, Number(body.max_results) || 5));
    const query = `petites entreprises micro entreprises TPE PME startups commerces indépendants nouveaux établissements ${sector} à ${city} activité services contact`;

    const response = await fetch("https://api.tavily.com/search", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: tavilyKey, query, search_depth: "basic", topic: "general",
        max_results: maxResults, include_answer: false, include_raw_content: false,
      }),
    });
    if (!response.ok) {
      console.error("Tavily error", response.status, (await response.text()).slice(0, 400));
      return json({ error: "La recherche a échoué. Vérifie la clé et les crédits Tavily." }, 502);
    }
    const result = await response.json();
    const results = Array.isArray(result.results) ? result.results : [];
    const excludedHosts = /(^|\.)(facebook\.com|instagram\.com|linkedin\.com|youtube\.com|wikipedia\.org|pagesjaunes\.[a-z.]+|goafricaonline\.com|africabizinfo\.com)$/i;
    const excludedPaths = /\/(annuaire|directory|category|tag|search|ministere|gouvernement|government)\b/i;
    const candidates = results.filter((r: any) => {
      if (typeof r.title !== "string" || typeof r.url !== "string") return false;
      try {
        const parsed = new URL(r.url);
        const host = parsed.hostname.replace(/^www\./, "");
        return !excludedHosts.test(host) && !excludedPaths.test(parsed.pathname) &&
          !/minist[eè]re|gouvernement|government|annuaire|directory|liste des entreprises/i.test(r.title);
      } catch { return false; }
    });
    const rows = candidates.map((r: any) => {
        const title = r.title.trim().slice(0, 250) || "Entreprise à vérifier";
        const evidence = String(r.content || "").slice(0, 4000);
        const service = serviceFor(sector + " " + title + " " + evidence);
        const rating = classify(evidence, r.url);
        const draft = draftFor(title, city, service, evidence);
        const smallBusinessTerms = /petite|micro|tpe|pme|startup|start-up|indépendant|commerce|boutique|local|artisan|restaurant|école|centre/i;
        const stage = /créé|création|lancé|lancement|nouveau|nouvelle|depuis 202[4-6]|startup|start-up/i.test(evidence) ? "Récent / à confirmer" : "Ancienneté non établie";
        return {
          company_name: title, sector, city, website: null, source_url: r.url, evidence,
          identified_need: "Hypothèse à vérifier : " + service,
          suggested_service: service, lead_score: Math.max(0, Math.min(100, Math.round((Number(r.score) || 0) * 100))),
          prospect_type: smallBusinessTerms.test(sector + " " + title + " " + evidence) ? "Petite structure / indépendant possible — à confirmer" : "Structure à qualifier",
          business_stage: stage, opportunity_grade: rating.grade, opportunity_reasons: rating.reason,
          automation_ideas: service,
          approach_strategy: "Vérifier d'abord l'activité réelle, la taille de la structure et le bon interlocuteur. Poser une question sur une tâche répétitive avant de présenter une solution. Ne pas supposer que l'entreprise a un problème.",
          objection_handling: "Si le budget est limité : proposer de commencer par un seul processus prioritaire. Si l'entreprise est déjà équipée : demander ce qui fonctionne mal avant de suggérer un remplacement. Si aucun besoin : remercier et ne pas insister.",
          draft_subject: draft.subject, draft_message: draft.message,
          status: "new", approval_status: "pending", created_by: userId,
          workspace_id: workspaceId,
        };
      });

    const sourceUrls = rows.map((row: any) => row.source_url).filter(Boolean);
    if (sourceUrls.length) {
      let duplicateQuery = supabase.from("prospecting_leads")
        .select("source_url").in("source_url", sourceUrls);
      duplicateQuery = workspaceId
        ? duplicateQuery.eq("workspace_id", workspaceId)
        : duplicateQuery.is("workspace_id", null);
      const { data: existing, error: duplicateError } = await duplicateQuery;
      if (duplicateError) return json({ error: "Impossible de vérifier les doublons avant enregistrement." }, 500);
      const knownSources = new Set((existing || []).map((item: any) => item.source_url));
      const freshRows = rows.filter((row: any) => !knownSources.has(row.source_url));
      rows.splice(0, rows.length, ...freshRows);
    }
    if (rows.length) {
      const { error: insertError } = await supabase.from("prospecting_leads").insert(rows);
      if (insertError) {
        console.error("Prospect insert error", insertError.message);
        return json({ error: "Résultats trouvés, mais l'enregistrement a échoué." }, 500);
      }
    }
    return json({
      ok: true, query, count: rows.length,
      prospects: rows.map(({ created_by, ...r }: any) => r),
      message: rows.length
        ? `${rows.length} résultats enregistrés dans votre espace privé. Chaque dossier attend votre validation avant toute prise de contact.`
        : "Aucun résultat trouvé. Essaie un autre secteur ou une autre zone.",
    });
  } catch (error) {
    console.error("prospecting-search error", error);
    return json({ error: "Une erreur inattendue est survenue pendant la prospection." }, 500);
  }
});