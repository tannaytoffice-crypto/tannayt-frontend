import React from "react";
import TrainerWorkspace from "./TrainerWorkspace";

/**
 * Espace Coach TANNAYT.
 * Le composant métier existant est conservé pour ne pas casser les requêtes Supabase.
 * Le rôle technique reste "trainer" dans la base.
 */
export default function CoachWorkspace({ supabase, user, onBack }) {
  return (
    <div className="tannayt-coach-workspace">
      <TrainerWorkspace
        supabase={supabase}
        user={user}
        onBack={onBack}
      />
    </div>
  );
}
