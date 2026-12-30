'use client'

import { useCallback, useEffect, useRef, useState } from "react"
import useDeploy from "../hooks/useDeploy"
import useArticle from "@/app/articles/hooks/useArticle"
import { toast } from "react-hot-toast"
import { Job } from "@/app/types/github"
import { calculateDuration } from "@/app/utils/time"
import Button from "@/app/components/Button"

interface ViewDeployInProgressProps {
  runId: number
  // avisa al padre (StartNewDeploy) que este run terminó, para que pueda volver a
  // habilitar el botón de lanzar un deploy nuevo
  onCompleted?: () => void
}

// a partir de este tiempo sin terminar, se muestra el aviso de "esto está tardando
// más de lo normal" -- un build+deploy normal de este sitio tarda unos 8-9 minutos
// (17k páginas), así que 12 minutos ya es una señal razonable de que algo no arrancó
// bien (ej. incidente de GitHub Actions con runners, ver TODO.md)
const SLOW_WARNING_MS = 12 * 60 * 1000

const ViewDeployInProgress = ({ runId, onCompleted }: ViewDeployInProgressProps) => {
    const [jobs, setJobs] = useState<Job[]>([])
    const [loading, setLoading] = useState(true)
    const [completed, setCompleted] = useState(false)
    const [conclusion, setConclusion] = useState<string | null>(null)
    // 'requesting': se está mandando el POST de cancelación a GitHub (dura milisegundos).
    // 'requested': GitHub ya aceptó el pedido (202) pero todavía no reflejó el run como
    // cancelado -- puede tardar un rato en reflejarse, así que el botón queda deshabilitado
    // con un texto distinto a "Cancelando..." para no dar la impresión de que quedó colgado
    const [cancelState, setCancelState] = useState<'idle' | 'requesting' | 'requested'>('idle')
    const [startedAt, setStartedAt] = useState<string | null>(null)
    const [now, setNow] = useState(() => Date.now())
    const {getProcess, getRun, cancelProcess} = useDeploy()
    const {markPublishedSynced} = useArticle()
    const handledCompletionRef = useRef(false)

    const fetchProgress = useCallback(async () => {
      if (!runId) return;
      try {
        const result = await getProcess(runId);
        if (result.error) {
          toast.error(result.error.message);
        }
        if (result.data) {
          setJobs(result.data.jobs || []);
        }
      } catch (error) {
        console.error("Error al obtener progreso:", error);
      } finally {
        setLoading(false);
      }
    }, [runId, getProcess]);

    const checkRunCompletion = useCallback(async (onComplete: () => void) => {
      if (!runId || handledCompletionRef.current) return;
      const result = await getRun(runId);
      if (result.data?.created_at) setStartedAt(result.data.created_at);
      if (result.data?.status !== "completed") return;

      handledCompletionRef.current = true;
      onComplete();
      setConclusion(result.data.conclusion ?? null);

      if (result.data.conclusion === "success") {
        const syncResult = await markPublishedSynced();
        if (syncResult.error) {
          toast.error(syncResult.error.message);
        } else {
          toast.success("Deploy exitoso: se actualizó el estado de las notas publicadas con cambios pendientes");
        }
      } else if (result.data.conclusion === "cancelled") {
        toast("Deploy cancelado.", { icon: "🚫" });
      } else {
        toast.error("El deploy terminó sin éxito. Revisá el detalle en GitHub Actions.");
      }
      // antes se llamaba router.refresh() acá para que "Procesos anteriores" (Server
      // Component) mueva este run a completado -- pero eso dispara una transición de
      // navegación cada vez que el polling detecta el final del deploy, y mientras esa
      // transición está en vuelo (esperando el RSC payload) los clicks en el sidebar
      // quedan en cola y parecen no responder. Se resuelve localmente en su lugar.
      setCompleted(true);
      onCompleted?.();
    }, [runId, getRun, markPublishedSynced, onCompleted]);

    useEffect(() => {
      fetchProgress();
      const interval = setInterval(() => {
        fetchProgress();
        checkRunCompletion(() => clearInterval(interval));
      }, 5000);
      return () => clearInterval(interval);
    }, [fetchProgress, checkRunCompletion]);

    // reloj propio para el aviso de "tardando de más" -- independiente del polling de
    // progreso de arriba, que puede no traer jobs todavía (ver comentario más abajo)
    useEffect(() => {
      if (completed) return;
      const tick = setInterval(() => setNow(Date.now()), 15000);
      return () => clearInterval(tick);
    }, [completed]);

    const handleCancel = async () => {
      if (!window.confirm("¿Cancelar este deploy en curso? Los cambios no se van a publicar.")) return;
      setCancelState('requesting');
      const result = await cancelProcess(runId);
      if (result.error) {
        toast.error(result.error.message);
        setCancelState('idle');
        return;
      }
      // GitHub acepta la cancelación de forma asíncrona (202) -- el polling de arriba
      // sigue viendo el run como en curso hasta que GitHub termina de procesarla (puede
      // tardar bastante más que unos segundos, sobre todo en un incidente de runners
      // como el que motivó este botón), así que no se asume completado acá, solo se
      // avisa y se sigue esperando -- 'requested' deja el botón deshabilitado pero con
      // un texto que deja claro que el pedido YA se mandó, en vez de "Cancelando..."
      // indefinidamente (que daba la impresión de que la cancelación en sí había
      // quedado colgada)
      setCancelState('requested');
      toast.success("Cancelación enviada. Puede tardar un rato en reflejarse del lado de GitHub.");
    };

    const elapsedMs = startedAt ? now - new Date(startedAt).getTime() : 0;
    const isSlow = !completed && elapsedMs > SLOW_WARNING_MS;

    // antes esto cortaba acá ("No hay información de progreso") sin mostrar el botón
    // de cancelar -- pero un run que quedó "Waiting for a runner" (ver TODO.md, caso
    // real de un incidente de GitHub Actions) todavía no tiene jobs reportados, así que
    // justo en ese estado el usuario se quedaba sin forma de cancelarlo desde acá
    const hasNoJobsYet = !loading && jobs.length === 0;

    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-2xl font-bold">Proceso Actual</h2>

        {loading && <p>🔄 Cargando progreso...</p>}

        {completed && conclusion === "success" && (
          <p className="text-green-700 font-semibold">
            ✅ Proceso completado. Podés ver el resultado en &quot;Procesos anteriores&quot; recargando la página.
          </p>
        )}
        {completed && conclusion === "cancelled" && (
          <p className="text-gray-700 font-semibold">
            🚫 Deploy cancelado. Los cambios no se publicaron -- podés lanzar uno nuevo cuando quieras.
          </p>
        )}
        {completed && conclusion !== "success" && conclusion !== "cancelled" && (
          <p className="text-red-700 font-semibold">
            ❌ El deploy terminó sin éxito ({conclusion ?? "desconocido"}). Revisá el detalle en GitHub Actions.
          </p>
        )}

        {!completed && isSlow && (
          <div className="flex flex-col gap-1 border-2 border-yellow-500 bg-yellow-50 rounded-md p-3">
            <p className="font-semibold">⚠️ Esto está tardando más de lo normal.</p>
            <p className="text-sm">
              Un deploy normal tarda unos 8-9 minutos. Si pasaron más de 12 y sigue sin avanzar,
              puede ser un problema de GitHub Actions (no de tu nota ni de este sitio) —
              revisá <a href="https://www.githubstatus.com" target="_blank" rel="noopener noreferrer" className="underline">githubstatus.com</a>.
              Si confirmás que está colgado, podés cancelarlo con el botón de abajo y reintentar en unos minutos.
            </p>
          </div>
        )}

        {cancelState === 'requested' && !completed && (
          <p className="text-sm text-gray-600">
            🚫 Ya se mandó el pedido de cancelación. GitHub puede tardar un rato en confirmarlo --
            esta pantalla se va a actualizar sola apenas lo haga.
          </p>
        )}

        {cancelState !== 'requested' && hasNoJobsYet && !completed && (
          <p>📭 Todavía no hay jobs corriendo (puede estar esperando que GitHub le asigne un runner).</p>
        )}

        {jobs.map((job) => (
          <div key={job.id} className="flex flex-col gap-2">
            <h4 className="text-xl font-bold">🛠 {job.name}</h4>
            {/* GitHub puede reportar el job antes de tener sus steps resueltos (ej.
                recién asignado a un runner, todavía arrancando) -- sin este caso, acá
                no se mostraba nada y parecía que la pantalla se había "vaciado" */}
            {job.steps.length === 0 ? (
              <p className="text-sm text-gray-600">🕒 Arrancando (esperando los pasos del job)...</p>
            ) : (
              <ul>
                {job.steps.map((step, index) => (
                  <li key={index}>
                    {step.name} → {step.status === "completed" ? "✅ in "+calculateDuration(step.started_at, step.completed_at)+"s" : step.status === "in_progress" ? "⏳" : "🕒"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}

        {!completed && (
          <Button danger disabled={cancelState !== 'idle'} onClick={handleCancel}>
            {cancelState === 'requesting'
              ? "Cancelando..."
              : cancelState === 'requested'
                ? "Cancelación enviada, esperando a GitHub..."
                : "Cancelar deploy"}
          </Button>
        )}
      </div>
    )
}

export default ViewDeployInProgress
