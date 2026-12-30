'use client'

import { useState } from "react"
import Button from "@/app/components/Button"
import useDeploy from "../hooks/useDeploy"
import { toast } from "react-hot-toast"
import ViewDeployInProgress from "./ViewDeployInProgress"

// cuántas veces reintentar encontrar el run recién lanzado en la lista de GitHub
// Actions -- el dispatch es async y el run tarda unos segundos en aparecer listado
const FIND_RUN_MAX_ATTEMPTS = 6
const FIND_RUN_DELAY_MS = 2000

interface StartNewDeployProps {
  // run ya en curso al cargar la página (resuelto por Deploy.tsx, Server Component)
  initialRunId: number | null
}

const StartNewDeploy = ({ initialRunId }: StartNewDeployProps) => {
  const {throwProcess, getActions} = useDeploy()
  const [fullRebuild, setFullRebuild] = useState(false)
  const [launching, setLaunching] = useState(false)
  // un solo estado para "qué run mostrar": el que ya venía corriendo del servidor,
  // o el que esta pestaña lanzó recién -- nunca los dos a la vez
  const [activeRunId, setActiveRunId] = useState<number | null>(initialRunId)

  const findNewRunId = async (attempt: number): Promise<number | null> => {
    const {data} = await getActions()
    const inProgress = data?.workflow_runs.find((run) => run.status !== "completed")
    if (inProgress) return inProgress.id
    if (attempt >= FIND_RUN_MAX_ATTEMPTS) return null
    await new Promise((resolve) => setTimeout(resolve, FIND_RUN_DELAY_MS))
    return findNewRunId(attempt + 1)
  }

  const handleThrowDeployProcess = async () => {
    setLaunching(true)
    const result = await throwProcess(fullRebuild)
    if (result.error) {
      toast.error(result.error.message)
      setLaunching(false)
      return
    }
    toast.success(
      fullRebuild
        ? "Proceso de build completo (desde cero) lanzado exitosamente"
        : "Proceso de build incremental lanzado exitosamente"
    )
    // se busca el run en el cliente (polling propio, sin router.refresh()) -- un
    // refresh acá reejecuta Deploy.tsx entero (Server Component) y mientras esa
    // transición está en vuelo, los clicks de navegación del sidebar quedan en cola
    // y parecen no responder (mismo bug que ya se había resuelto para cuando el
    // deploy TERMINA, ver comentario en ViewDeployInProgress.tsx)
    const runId = await findNewRunId(0)
    if (runId) setActiveRunId(runId)
    setLaunching(false)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input
          id="full-rebuild"
          type="checkbox"
          checked={fullRebuild}
          onChange={(e) => setFullRebuild(e.target.checked)}
        />
        <label htmlFor="full-rebuild">
          Build completo desde cero (ignora la cache; usar si algo quedó mal generado)
        </label>
      </div>
      <Button
        onClick={handleThrowDeployProcess}
        disabled={launching || activeRunId !== null}
      >
        {launching
          ? "Lanzando..."
          : activeRunId !== null
            ? "Ya hay un despliegue en curso"
            : "Lanzar proceso de despliegue"}
      </Button>
      {activeRunId && (
        <ViewDeployInProgress runId={activeRunId} onCompleted={() => setActiveRunId(null)} />
      )}
    </div>
 )
}

export default StartNewDeploy
