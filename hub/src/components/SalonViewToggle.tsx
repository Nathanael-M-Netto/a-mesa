"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  readViewPreference,
  TABLE_VIEW_PREFERENCE_KEY,
  writeViewPreference,
  type TableViewMode,
} from "@a-mesa/tabletop-core/preferences";

// A API exige a chave explícita para gravar no localStorage; sem ela só mexe
// no `?view=` da URL, que a navegação descarta.
const KEY = TABLE_VIEW_PREFERENCE_KEY;

/**
 * Alternância 2D/3D d'A Mesa. O salão clássico (grade de cards em `/`) é o
 * modo 2D; o salão WebGL (`/3d`) é o 3D. A escolha persiste na chave canônica
 * da família (`a-mesa-table-view-v1`) — a mesma que os jogos usam — então o
 * modo acompanha o jogador entre o salão e as mesas.
 */
export function SalonViewToggle({ current }: { current: TableViewMode }) {
  const router = useRouter();

  // A visão atual já vem da rota (2d em `/`, 3d em `/3d`); só mantemos a
  // preferência salva alinhada com onde o jogador está.
  useEffect(() => {
    writeViewPreference(current, { key: KEY });
  }, [current]);

  const go = (mode: TableViewMode) => {
    if (mode === current) return;
    writeViewPreference(mode, { key: KEY });
    router.push(mode === "3d" ? "/3d" : "/");
  };

  return (
    <div className="salon-view-toggle" role="group" aria-label="Visão do salão">
      <span>a mesa em</span>
      <div className="salon-view-switch">
        <button
          type="button"
          data-active={current === "2d" || undefined}
          aria-pressed={current === "2d"}
          onClick={() => go("2d")}
        >
          2D
        </button>
        <button
          type="button"
          data-active={current === "3d" || undefined}
          aria-pressed={current === "3d"}
          onClick={() => go("3d")}
        >
          3D
        </button>
      </div>
    </div>
  );
}

/**
 * Ao cair em `/`, respeita a última visão escolhida: se o jogador estava no
 * salão 3D, volta pra lá. Guardado para nunca prender quem quer o 2D — só
 * segue a preferência salva, e o toggle no 3D reescreve pra 2D quando ele
 * quiser ficar.
 */
export function SalonLastViewRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (readViewPreference({ key: KEY, fallback: "2d" }) === "3d") router.replace("/3d");
  }, [router]);
  return null;
}
