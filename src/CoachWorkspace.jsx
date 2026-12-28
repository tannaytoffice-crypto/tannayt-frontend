import React from "react";
import TrainerWorkspace from "./TrainerWorkspace";

/**
 * Espace Coach TANNAYT.
 * Le composant métier existant est conservé pour ne pas casser les requêtes Supabase.
 * Le rôle technique reste "trainer" dans la base.
 */
export default function CoachWorkspace({ supabase, user, onBack, onNavigate }) {
  return (
    <div className="tannayt-coach-workspace">
      <div style={{display:"flex",gap:8,flexWrap:"wrap",padding:"12px 16px",background:"#fffdf8",borderBottom:"1px solid #e8e1d4"}}><b style={{alignSelf:"center",fontSize:12,marginRight:6}}>Explorer TANNAYT :</b><button className="outline-btn compact" onClick={()=>onNavigate?.("services")}>Services d’automatisation</button><button className="outline-btn compact" onClick={()=>onNavigate?.("formations")}>Formations TANNAYT</button><button className="outline-btn compact" onClick={()=>onNavigate?.("ebooks")}>E-books TANNAYT</button><button className="outline-btn compact" onClick={()=>onNavigate?.("workflows")}>Solutions</button></div>
      <TrainerWorkspace
        supabase={supabase}
        user={user}
        onBack={onBack}
      />
    </div>
  );
}
